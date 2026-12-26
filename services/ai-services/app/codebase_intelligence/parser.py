"""Repository ingestion parser: ZIP/GitHub extraction, ignore rules, secret redaction,
Tree-sitter + language-specific symbol & relationship extraction, and chunking.
"""

from __future__ import annotations

import fnmatch
import hashlib
import io
import json
import re
import zipfile
from collections import Counter
from pathlib import Path
from typing import Any, Optional

from app.codebase_intelligence.config import get_codebase_settings
from app.core import github_http
from app.core.logging import get_logger

logger = get_logger()

# Directories always skipped
IGNORED_DIRS = {
    "node_modules", ".git", "dist", "build", "target", ".next", ".nuxt",
    ".venv", "venv", "env", "__pycache__", ".pytest_cache", ".mypy_cache",
    ".idea", ".vscode", "coverage", ".gradle", ".mvn", "vendor", "bin", "obj",
    "out", ".turbo", ".cache", "site-packages",
}

# Lockfiles and generated noise skipped
IGNORED_FILENAMES = {
    "package-lock.json", "yarn.lock", "pnpm-lock.yaml", "poetry.lock",
    "cargo.lock", "composer.lock", "gemfile.lock", "go.sum", ".ds_store",
    "thumbs.db",
}

# Sensitive env / key files strictly excluded (never indexed or stored)
SENSITIVE_FILENAMES = {
    ".env", ".env.local", ".env.production", ".env.development", ".env.staging",
    ".env.test", "id_rsa", "id_ed25519", ".npmrc", ".pypirc",
}
SENSITIVE_EXTENSIONS = {".pem", ".key", ".p12", ".pfx", ".jks", ".keystore"}

# Supported extensions -> language
SUPPORTED_EXTENSIONS: dict[str, str] = {
    ".java": "java",
    ".py": "python",
    ".js": "javascript",
    ".mjs": "javascript",
    ".cjs": "javascript",
    ".jsx": "jsx",
    ".ts": "typescript",
    ".tsx": "tsx",
    ".go": "go",
    ".c": "c",
    ".h": "c",
    ".cpp": "cpp",
    ".cc": "cpp",
    ".cxx": "cpp",
    ".hpp": "cpp",
    ".sql": "sql",
    ".json": "json",
    ".yaml": "yaml",
    ".yml": "yaml",
    ".xml": "xml",
    ".md": "markdown",
    ".mdx": "markdown",
    ".txt": "text",
    ".pdf": "pdf",
    ".toml": "toml",
    ".ini": "ini",
    ".properties": "properties",
    ".gradle": "groovy",
    ".dockerfile": "dockerfile",
}

SPECIAL_FILENAMES: dict[str, str] = {
    "dockerfile": "dockerfile",
    "makefile": "makefile",
    "pom.xml": "xml",
    "build.gradle": "groovy",
    "requirements.txt": "text",
    "pyproject.toml": "toml",
    "package.json": "json",
    "go.mod": "go",
}

# Tree-sitter grammar mapping
TS_GRAMMAR_MAP: dict[str, str] = {
    "python": "python",
    "javascript": "javascript",
    "jsx": "javascript",
    "typescript": "typescript",
    "tsx": "tsx",
    "java": "java",
    "go": "go",
    "c": "c",
    "cpp": "cpp",
}

# Secret redaction patterns (defense-in-depth before storage/embedding)
_SECRET_PATTERNS = [
    re.compile(r"(?i)(api[_-]?key|secret[_-]?key|access[_-]?token|private[_-]?key|password|passwd)\s*[:=]\s*['\"][^'\"\n]{8,}['\"]"),
    re.compile(r"gh[pousr]_[A-Za-z0-9_]{20,}"),
    re.compile(r"sk-[A-Za-z0-9]{20,}"),
    re.compile(r"pcsk_[A-Za-z0-9_-]{20,}"),
    re.compile(r"AKIA[0-9A-Z]{16}"),
    re.compile(r"-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----[\s\S]*?-----END (?:RSA |EC |OPENSSH )?PRIVATE KEY-----"),
]

_ts_get_parser = None
_ts_checked = False


def _load_ts_parser(lang: str):
    global _ts_get_parser, _ts_checked
    if not _ts_checked:
        _ts_checked = True
        try:
            from tree_sitter_language_pack import get_parser
            _ts_get_parser = get_parser
        except Exception:
            _ts_get_parser = None
    if not _ts_get_parser:
        return None
    grammar = TS_GRAMMAR_MAP.get(lang)
    if not grammar:
        return None
    try:
        return _ts_get_parser(grammar)
    except Exception:
        return None


def redact_secrets(text: str) -> str:
    redacted = text
    for pat in _SECRET_PATTERNS:
        redacted = pat.sub("[REDACTED_SECRET]", redacted)
    return redacted


def safe_normalize_path(raw_path: str) -> Optional[str]:
    norm = raw_path.replace("\\", "/").lstrip("/")
    parts = [p for p in norm.split("/") if p not in ("", ".")]
    if not parts or any(p == ".." for p in parts):
        return None
    return "/".join(parts)


def parse_gitignore(content: str) -> list[str]:
    patterns: list[str] = []
    for line in content.splitlines():
        s = line.strip()
        if not s or s.startswith("#") or s.startswith("!"):
            continue
        patterns.append(s.rstrip("/"))
    return patterns


def is_ignored_path(rel_path: str, gitignore_patterns: list[str]) -> bool:
    parts = rel_path.split("/")
    filename = parts[-1]
    lower_name = filename.lower()

    # Check ignored dirs
    for part in parts[:-1]:
        if part.lower() in IGNORED_DIRS:
            return True

    # Sensitive files & extensions
    if lower_name in SENSITIVE_FILENAMES or lower_name.startswith(".env."):
        if not lower_name.endswith(".example") and not lower_name.endswith(".sample"):
            return True
    ext = Path(filename).suffix.lower()
    if ext in SENSITIVE_EXTENSIONS:
        return True

    # Lockfiles
    if lower_name in IGNORED_FILENAMES:
        return True

    # Minified / generated assets
    if lower_name.endswith(".min.js") or lower_name.endswith(".min.css") or lower_name.endswith(".map"):
        return True

    # .gitignore patterns
    for pat in gitignore_patterns:
        if fnmatch.fnmatch(rel_path, pat) or fnmatch.fnmatch(filename, pat) or any(fnmatch.fnmatch(p, pat) for p in parts):
            return True

    return False


def detect_language(rel_path: str) -> Optional[str]:
    name = rel_path.rsplit("/", 1)[-1].lower()
    if name in SPECIAL_FILENAMES:
        return SPECIAL_FILENAMES[name]
    ext = Path(name).suffix.lower()
    return SUPPORTED_EXTENSIONS.get(ext)


def _extract_pdf_text(raw_bytes: bytes) -> str:
    try:
        import pypdf
        reader = pypdf.PdfReader(io.BytesIO(raw_bytes))
        return "\n\n".join((page.extract_text() or "") for page in reader.pages)
    except Exception:
        # Lightweight fallback: extract printable ASCII runs
        return re.sub(r"[^\x20-\x7E\n\r\t]", " ", raw_bytes.decode("latin-1", errors="ignore"))[:50_000]


def _is_binary(raw_bytes: bytes) -> bool:
    if not raw_bytes:
        return False
    sample = raw_bytes[:4096]
    return b"\x00" in sample


def extract_zip_files(zip_bytes: bytes) -> list[dict[str, Any]]:
    """Safely extract supported text/code/doc files from a ZIP archive."""
    cfg = get_codebase_settings()
    if len(zip_bytes) > cfg.codebase_max_zip_bytes:
        raise ValueError(f"ZIP exceeds maximum allowed size ({cfg.codebase_max_zip_bytes // (1024 * 1024)} MB)")

    raw_entries: list[tuple[str, bytes]] = []
    with zipfile.ZipFile(io.BytesIO(zip_bytes), "r") as zf:
        total_uncompressed = 0
        for info in zf.infolist():
            if info.is_dir():
                continue
            norm = safe_normalize_path(info.filename)
            if not norm:
                continue
            total_uncompressed += info.file_size
            # Zip-bomb guard (max 5x zip limit)
            if total_uncompressed > cfg.codebase_max_zip_bytes * 5:
                raise ValueError("ZIP archive uncompressed size exceeds safety limit")
            if info.file_size > cfg.codebase_max_file_bytes:
                continue
            raw_entries.append((norm, zf.read(info.filename)))

    # Strip single common top-level directory (typical for GitHub ZIP downloads)
    if raw_entries:
        first_segments = {p.split("/")[0] for p, _ in raw_entries if "/" in p}
        all_have_slash = all("/" in p for p, _ in raw_entries)
        if all_have_slash and len(first_segments) == 1:
            prefix = next(iter(first_segments)) + "/"
            raw_entries = [(p[len(prefix):], b) for p, b in raw_entries if len(p) > len(prefix)]

    gitignore_patterns: list[str] = []
    for p, b in raw_entries:
        if p == ".gitignore":
            gitignore_patterns = parse_gitignore(b.decode("utf-8", errors="ignore"))
            break

    files: list[dict[str, Any]] = []
    for rel_path, raw in raw_entries:
        if len(files) >= cfg.codebase_max_files:
            break
        if is_ignored_path(rel_path, gitignore_patterns):
            continue
        lang = detect_language(rel_path)
        if not lang:
            continue
        if lang == "pdf":
            text = _extract_pdf_text(raw)
        else:
            if _is_binary(raw):
                continue
            text = raw.decode("utf-8", errors="replace")
        text = redact_secrets(text)
        content_hash = hashlib.sha256(text.encode("utf-8")).hexdigest()[:16]
        files.append({
            "file_path": rel_path,
            "language": lang,
            "size_bytes": len(text.encode("utf-8")),
            "line_count": text.count("\n") + 1,
            "content_hash": content_hash,
            "content": text,
        })
    return files


async def fetch_github_repo_files(
    repo_owner: str,
    repo_name: str,
    branch: str = "main",
    github_token: Optional[str] = None,
) -> tuple[list[dict[str, Any]], Optional[str]]:
    """Fetch supported files and HEAD commit SHA from GitHub via REST API."""
    cfg = get_codebase_settings()
    headers = {"Accept": "application/vnd.github+json", "User-Agent": "patchline-codebase-intelligence"}
    if github_token:
        headers["Authorization"] = f"Bearer {github_token}"

    client = github_http.get_client()

    # Resolve branch SHA
    commit_sha: Optional[str] = None
    ref_resp = await client.get(
        f"https://api.github.com/repos/{repo_owner}/{repo_name}/branches/{branch}",
        headers=headers,
    )
    if ref_resp.status_code == 200:
        commit_sha = (ref_resp.json().get("commit") or {}).get("sha")
    elif ref_resp.status_code == 404 and branch == "main":
        # Try master fallback
        ref_resp = await client.get(
            f"https://api.github.com/repos/{repo_owner}/{repo_name}/branches/master",
            headers=headers,
        )
        if ref_resp.status_code == 200:
            branch = "master"
            commit_sha = (ref_resp.json().get("commit") or {}).get("sha")

    tree_resp = await client.get(
        f"https://api.github.com/repos/{repo_owner}/{repo_name}/git/trees/{branch}?recursive=1",
        headers=headers,
    )
    if tree_resp.status_code >= 400:
        raise RuntimeError(f"GitHub tree fetch failed ({tree_resp.status_code}): {tree_resp.text[:200]}")

    tree_items = tree_resp.json().get("tree") or []
    gitignore_patterns: list[str] = []

    # Check if .gitignore exists
    for item in tree_items:
        if item.get("path") == ".gitignore" and item.get("type") == "blob":
            raw_url = f"https://raw.githubusercontent.com/{repo_owner}/{repo_name}/{branch}/.gitignore"
            r = await client.get(raw_url, headers=headers)
            if r.status_code == 200:
                gitignore_patterns = parse_gitignore(r.text)
            break

    candidates: list[dict[str, Any]] = []
    for item in tree_items:
        if item.get("type") != "blob":
            continue
        rel = safe_normalize_path(item.get("path", ""))
        if not rel or is_ignored_path(rel, gitignore_patterns):
            continue
        if (item.get("size") or 0) > cfg.codebase_max_file_bytes:
            continue
        lang = detect_language(rel)
        if not lang:
            continue
        candidates.append({"path": rel, "lang": lang})
        if len(candidates) >= cfg.codebase_max_files:
            break

    import asyncio
    sem = asyncio.Semaphore(8)

    async def _download(entry: dict[str, Any]) -> Optional[dict[str, Any]]:
        async with sem:
            raw_url = f"https://raw.githubusercontent.com/{repo_owner}/{repo_name}/{branch}/{entry['path']}"
            try:
                resp = await client.get(raw_url, headers=headers)
                if resp.status_code != 200:
                    return None
                raw = resp.content
                if entry["lang"] == "pdf":
                    text = _extract_pdf_text(raw)
                else:
                    if _is_binary(raw):
                        return None
                    text = raw.decode("utf-8", errors="replace")
                text = redact_secrets(text)
                return {
                    "file_path": entry["path"],
                    "language": entry["lang"],
                    "size_bytes": len(text.encode("utf-8")),
                    "line_count": text.count("\n") + 1,
                    "content_hash": hashlib.sha256(text.encode("utf-8")).hexdigest()[:16],
                    "content": text,
                }
            except Exception:
                return None

    downloaded = await asyncio.gather(*(_download(c) for c in candidates))
    files = [f for f in downloaded if f is not None]
    return files, commit_sha


# ── Deterministic Symbol, Relationship, Framework & Dependency Extraction ─────


def detect_frameworks_and_dependencies(files: list[dict[str, Any]]) -> tuple[list[str], list[str], list[str]]:
    """Return (languages, frameworks, dependencies) from repository files."""
    lang_counts: Counter[str] = Counter()
    frameworks: set[str] = set()
    dependencies: set[str] = set()

    for f in files:
        lang = f["language"]
        if lang not in ("text", "markdown", "json", "yaml", "xml", "ini", "toml"):
            lang_counts[lang] += 1
        path = f["file_path"].lower()
        content = f["content"]

        if path.endswith("package.json"):
            try:
                pkg = json.loads(content)
                deps = {**(pkg.get("dependencies") or {}), **(pkg.get("devDependencies") or {})}
                for d in list(deps.keys())[:40]:
                    dependencies.add(d)
                if "next" in deps:
                    frameworks.add("Next.js")
                if "react" in deps:
                    frameworks.add("React")
                if "express" in deps:
                    frameworks.add("Express")
                if "@nestjs/core" in deps:
                    frameworks.add("NestJS")
                if "fastify" in deps:
                    frameworks.add("Fastify")
                if "mongoose" in deps or "prisma" in deps:
                    frameworks.add("ORM/ODM")
            except Exception:
                pass
        elif path.endswith("requirements.txt") or path.endswith("pyproject.toml"):
            low = content.lower()
            for line in content.splitlines():
                m = re.match(r"^\s*([A-Za-z0-9_.-]+)", line)
                if m and not line.strip().startswith("#"):
                    dependencies.add(m.group(1))
            if "fastapi" in low:
                frameworks.add("FastAPI")
            if "django" in low:
                frameworks.add("Django")
            if "flask" in low:
                frameworks.add("Flask")
            if "sqlalchemy" in low:
                frameworks.add("SQLAlchemy")
        elif path.endswith("pom.xml") or path.endswith("build.gradle"):
            low = content.lower()
            if "spring-boot" in low or "springframework" in low:
                frameworks.add("Spring Boot")
            if "hibernate" in low or "spring-data-jpa" in low:
                frameworks.add("Spring Data JPA")
            for m in re.finditer(r"<artifactId>([^<]+)</artifactId>", content):
                dependencies.add(m.group(1))
        elif path.endswith("go.mod"):
            low = content.lower()
            if "gin-gonic/gin" in low:
                frameworks.add("Gin")
            if "gofiber/fiber" in low:
                frameworks.add("Fiber")
            if "labstack/echo" in low:
                frameworks.add("Echo")
            for m in re.finditer(r"^\s*([a-zA-Z0-9./_-]+)\s+v[\d.]+", content, re.M):
                dependencies.add(m.group(1))

    languages = [lang for lang, _ in lang_counts.most_common(8)]
    return languages, sorted(frameworks), sorted(list(dependencies))[:60]


def _extract_symbols_treesitter(file_path: str, lang: str, content: str) -> Optional[dict[str, Any]]:
    parser = _load_ts_parser(lang)
    if parser is None:
        return None
    try:
        src_bytes = content.encode("utf-8", errors="replace")
        tree = parser.parse(src_bytes)
    except Exception:
        return None

    symbols: list[dict[str, Any]] = []
    imports: list[str] = []
    calls: list[dict[str, Any]] = []
    inherits: list[dict[str, str]] = []

    def _text(node) -> str:
        return src_bytes[node.start_byte:node.end_byte].decode("utf-8", errors="replace")

    def _name_child(node) -> Optional[str]:
        for field in ("name", "declarator"):
            child = node.child_by_field_name(field)
            if child is not None:
                t = _text(child).strip()
                # For C/C++ function_declarator, extract identifier
                m = re.match(r"([A-Za-z_][A-Za-z0-9_]*)", t)
                return m.group(1) if m else t[:80]
        for child in node.children:
            if child.type in ("identifier", "type_identifier", "property_identifier"):
                return _text(child).strip()
        return None

    def _walk(node, current_scope: Optional[str] = None):
        ntype = node.type
        next_scope = current_scope

        # Classes / Interfaces / Structs
        if ntype in (
            "class_definition", "class_declaration", "interface_declaration",
            "type_spec", "struct_specifier", "class_specifier",
        ):
            name = _name_child(node)
            if name:
                kind = "Interface" if "interface" in ntype else "Class"
                symbols.append({
                    "name": name,
                    "kind": kind,
                    "start_line": node.start_point[0] + 1,
                    "end_line": node.end_point[0] + 1,
                    "parent": current_scope,
                })
                next_scope = name
                # Extract inheritance (superclass / extends / implements)
                header_line = _text(node).splitlines()[0] if _text(node) else ""
                for inh_m in re.finditer(r"\b(?:extends|implements)\s+([A-Za-z0-9_.,\s]+)", header_line):
                    for base in re.split(r"[,\s]+", inh_m.group(1).strip()):
                        if base and base not in ("implements", "extends", "{"):
                            inherits.append({"child": name, "parent": base, "rel": "IMPLEMENTS" if "implements" in inh_m.group(0) else "EXTENDS"})
                if lang == "python":
                    py_m = re.match(r"class\s+[A-Za-z0-9_]+\s*\(([^)]+)\)", header_line)
                    if py_m:
                        for base in py_m.group(1).split(","):
                            b = base.strip().split(".")[-1]
                            if b and b not in ("object", "BaseModel"):
                                inherits.append({"child": name, "parent": b, "rel": "INHERITS_FROM"})

        # Functions / Methods
        elif ntype in (
            "function_definition", "function_declaration", "method_definition",
            "method_declaration", "arrow_function",
        ):
            name = _name_child(node)
            if not name and ntype == "arrow_function" and node.parent and node.parent.type == "variable_declarator":
                name = _name_child(node.parent)
            if name and name not in ("if", "for", "while", "switch", "catch"):
                kind = "Method" if current_scope else "Function"
                symbols.append({
                    "name": name,
                    "kind": kind,
                    "start_line": node.start_point[0] + 1,
                    "end_line": node.end_point[0] + 1,
                    "parent": current_scope,
                })
                next_scope = f"{current_scope}.{name}" if current_scope else name

        # Imports
        elif ntype in (
            "import_statement", "import_from_statement", "import_declaration",
            "preproc_include", "import_spec",
        ):
            imp_text = _text(node).strip()
            if imp_text:
                imports.append(imp_text[:200])

        # Function / Method Calls
        elif ntype in ("call", "call_expression", "method_invocation"):
            fn_node = node.child_by_field_name("function") or node.child_by_field_name("name")
            if fn_node is not None:
                callee = _text(fn_node).strip().split(".")[-1]
                if re.match(r"^[A-Za-z_][A-Za-z0-9_]{1,60}$", callee):
                    calls.append({
                        "caller": current_scope or file_path,
                        "callee": callee,
                        "line": node.start_point[0] + 1,
                    })

        for child in node.children:
            _walk(child, next_scope)

    _walk(tree.root_node, None)
    return {"symbols": symbols, "imports": imports, "calls": calls, "inherits": inherits}


def _extract_apis_and_tables(file_path: str, lang: str, content: str) -> tuple[list[dict[str, Any]], list[dict[str, Any]]]:
    """Deterministic extraction of HTTP API endpoints and SQL/ORM database tables."""
    apis: list[dict[str, Any]] = []
    tables: list[dict[str, Any]] = []
    lines = content.splitlines()

    for idx, line in enumerate(lines, 1):
        # FastAPI / Flask / Express / NestJS / Spring Boot / Gin
        m = re.search(
            r"@(?:app|router)\.(get|post|put|patch|delete)\(\s*['\"]([^'\"]+)['\"]",
            line,
            re.IGNORECASE,
        )
        if m:
            apis.append({"method": m.group(1).upper(), "path": m.group(2), "file_path": file_path, "line": idx})
        m2 = re.search(
            r"@(Get|Post|Put|Patch|Delete|Request)Mapping\(\s*(?:value\s*=\s*)?['\"]([^'\"]+)['\"]",
            line,
        )
        if m2:
            method = "ANY" if m2.group(1) == "Request" else m2.group(1).upper()
            apis.append({"method": method, "path": m2.group(2), "file_path": file_path, "line": idx})
        m3 = re.search(
            r"\b(?:router|app)\.(get|post|put|patch|delete)\(\s*['\"]([^'\"]+)['\"]",
            line,
        )
        if m3:
            apis.append({"method": m3.group(1).upper(), "path": m3.group(2), "file_path": file_path, "line": idx})

        # SQL CREATE TABLE / FROM / JOIN / INTO / JPA @Table / Mongoose model / Supabase .from()
        for tpat in (
            r"(?i)\bCREATE\s+TABLE\s+(?:IF\s+NOT\s+EXISTS\s+)?[`\"']?([A-Za-z_][A-Za-z0-9_]*)[`\"']?",
            r"@Table\(\s*name\s*=\s*['\"]([A-Za-z_][A-Za-z0-9_]*)['\"]",
            r"__tablename__\s*=\s*['\"]([A-Za-z_][A-Za-z0-9_]*)['\"]",
            r"\.from\(\s*['\"]([A-Za-z_][A-Za-z0-9_]*)['\"]\s*\)",
            r"(?i)\b(?:INTO|UPDATE|FROM)\s+([a-z_][a-z0-9_]{2,40})\b",
        ):
            tm = re.search(tpat, line)
            if tm:
                tname = tm.group(1)
                if tname.lower() not in ("select", "where", "values", "set", "table", "index", "react", "next", "typing", "pathlib", "datetime", "os", "sys", "re"):
                    tables.append({"name": tname, "file_path": file_path, "line": idx})

    # Deduplicate per file
    seen_apis: set[tuple[str, str]] = set()
    uniq_apis = []
    for a in apis:
        k = (a["method"], a["path"])
        if k not in seen_apis:
            seen_apis.add(k)
            uniq_apis.append(a)

    seen_tables: set[str] = set()
    uniq_tables = []
    for t in tables:
        if t["name"] not in seen_tables:
            seen_tables.add(t["name"])
            uniq_tables.append(t)

    return uniq_apis, uniq_tables


def analyze_file(file_doc: dict[str, Any]) -> dict[str, Any]:
    """Extract symbols, imports, calls, inheritance, API endpoints, and DB tables."""
    file_path = file_doc["file_path"]
    lang = file_doc["language"]
    content = file_doc["content"]

    ts_res = _extract_symbols_treesitter(file_path, lang, content)
    if ts_res is None:
        # Fallback lightweight regex extraction for non-TS languages (SQL, Markdown, etc.)
        ts_res = {"symbols": [], "imports": [], "calls": [], "inherits": []}
        if lang == "markdown":
            for idx, line in enumerate(content.splitlines(), 1):
                if line.startswith("#"):
                    title = line.lstrip("#").strip()[:80]
                    if title:
                        ts_res["symbols"].append({"name": title, "kind": "Section", "start_line": idx, "end_line": idx, "parent": None})

    apis, tables = _extract_apis_and_tables(file_path, lang, content)
    return {
        "file_path": file_path,
        "language": lang,
        "symbols": ts_res["symbols"],
        "imports": ts_res["imports"],
        "calls": ts_res["calls"],
        "inherits": ts_res["inherits"],
        "apis": apis,
        "tables": tables,
    }


def chunk_file(
    repository_id: str,
    file_doc: dict[str, Any],
    analysis: dict[str, Any],
    commit_sha: Optional[str] = None,
) -> list[dict[str, Any]]:
    """Produce line-indexed semantic chunks (symbol-aligned where available, else sliding window)."""
    cfg = get_codebase_settings()
    lines = file_doc["content"].splitlines()
    if not lines:
        return []

    file_path = file_doc["file_path"]
    lang = file_doc["language"]
    content_hash = file_doc["content_hash"]
    chunks: list[dict[str, Any]] = []

    is_doc = lang in ("markdown", "text", "pdf")
    chunk_type = "documentation" if is_doc else ("configuration" if lang in ("json", "yaml", "xml", "toml", "ini", "properties") else "code")

    # Symbol-level chunks for code files with extracted symbols
    symbols = [s for s in analysis.get("symbols", []) if s.get("kind") in ("Class", "Interface", "Function", "Method")]
    covered_ranges: list[tuple[int, int]] = []
    for sym in symbols[:40]:
        start = max(1, int(sym["start_line"]))
        end = min(len(lines), int(sym["end_line"]))
        if end - start > cfg.codebase_chunk_lines:
            end = start + cfg.codebase_chunk_lines
        snippet = "\n".join(lines[start - 1 : end]).strip()
        if len(snippet) < 20:
            continue
        sym_id = f"{repository_id}:{file_path}:{sym['name']}:{start}"
        chunks.append({
            "chunk_id": hashlib.sha256(sym_id.encode("utf-8")).hexdigest()[:24],
            "repository_id": repository_id,
            "file_path": file_path,
            "language": lang,
            "chunk_type": sym["kind"].lower(),
            "symbol_name": sym["name"],
            "symbol_id": sym_id,
            "start_line": start,
            "end_line": end,
            "commit_sha": commit_sha or "",
            "content_hash": content_hash,
            "text": f"File: {file_path} ({lang}) | {sym['kind']}: {sym['name']} (lines {start}-{end})\n{snippet[:3500]}",
        })
        covered_ranges.append((start, end))

    # Sliding-window file chunks to ensure full file/doc coverage
    step = max(20, cfg.codebase_chunk_lines - cfg.codebase_chunk_overlap)
    for start_idx in range(0, len(lines), step):
        start_line = start_idx + 1
        end_line = min(len(lines), start_idx + cfg.codebase_chunk_lines)
        # Skip if already completely covered by a symbol chunk
        if any(cs <= start_line and ce >= end_line for cs, ce in covered_ranges):
            continue
        snippet = "\n".join(lines[start_idx:end_line]).strip()
        if len(snippet) < 15:
            continue
        cid_raw = f"{repository_id}:{file_path}:win:{start_line}-{end_line}"
        chunks.append({
            "chunk_id": hashlib.sha256(cid_raw.encode("utf-8")).hexdigest()[:24],
            "repository_id": repository_id,
            "file_path": file_path,
            "language": lang,
            "chunk_type": chunk_type,
            "symbol_name": "",
            "symbol_id": "",
            "start_line": start_line,
            "end_line": end_line,
            "commit_sha": commit_sha or "",
            "content_hash": content_hash,
            "text": f"File: {file_path} ({lang}, lines {start_line}-{end_line})\n{snippet[:3500]}",
        })
        if end_line >= len(lines):
            break

    return chunks
