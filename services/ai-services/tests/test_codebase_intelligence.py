"""Automated tests for PatchLine Codebase Intelligence.

Covers:
  - 3 target stacks: Java/Spring Boot, Python/FastAPI, Next.js/TypeScript
  - ZIP security (Zip Slip rejection, .env exclusion, secret redaction, ignore rules)
  - Deterministic knowledge graph construction (APIs, DB tables, symbols, calls, inheritance)
  - Pinecone per-repository namespace isolation
  - Hybrid Graph RAG query classification
  - Voice tool authorization & repository isolation
"""

from __future__ import annotations

import io
import zipfile
from unittest.mock import AsyncMock, MagicMock, patch

import pytest

from app.codebase_intelligence import neo4j_store, parser, pinecone_store, rag_engine, repo_store, voice_tools


def _make_zip(file_map: dict[str, str]) -> bytes:
    buf = io.BytesIO()
    with zipfile.ZipFile(buf, "w", zipfile.ZIP_DEFLATED) as zf:
        for path, content in file_map.items():
            zf.writestr(path, content)
    return buf.getvalue()


# ── 1. Multi-language ZIP extraction, security & graph tests ──────────────────


def test_java_spring_boot_ingestion_and_graph():
    zbytes = _make_zip({
        "spring-app/pom.xml": "<project><dependencies><dependency><artifactId>spring-boot-starter-web</artifactId></dependency></dependencies></project>",
        "spring-app/src/main/java/OrderController.java": """
            @RestController
            public class OrderController extends BaseController {
                @GetMapping("/api/orders")
                public List<Order> listOrders() {
                    return orderService.findAll();
                }
            }
        """,
        "spring-app/src/main/java/OrderEntity.java": """
            @Table(name = "customer_orders")
            public class OrderEntity {}
        """,
        "spring-app/.env": "DB_PASSWORD=supersecret",
        "spring-app/target/compiled.class": "\x00\x01binary",
    })

    files = parser.extract_zip_files(zbytes)
    paths = [f["file_path"] for f in files]
    assert "pom.xml" in paths
    assert "src/main/java/OrderController.java" in paths
    assert ".env" not in paths
    assert not any("target/" in p for p in paths)

    langs, frameworks, deps = parser.detect_frameworks_and_dependencies(files)
    assert "java" in langs
    assert "Spring Boot" in frameworks
    assert "spring-boot-starter-web" in deps

    analyses = [parser.analyze_file(f) for f in files]
    nodes, edges = neo4j_store.build_graph_elements("repo-java", "acme/spring-app", files, analyses, frameworks, deps)
    node_types = {n["type"] for n in nodes}
    edge_types = {e["type"] for e in edges}
    assert "API" in node_types
    assert "DatabaseTable" in node_types
    assert "EXPOSES" in edge_types
    assert "QUERIES" in edge_types
    assert any(n["label"] == "GET /api/orders" for n in nodes)
    assert any(n["label"] == "customer_orders" for n in nodes)


def test_python_fastapi_ingestion_secret_redaction_and_traversal():
    zbytes = _make_zip({
        "../../etc/passwd": "root:x:0:0",
        "fastapi-app/requirements.txt": "fastapi==0.115.0\nsqlalchemy==2.0.0\n",
        "fastapi-app/app/routes.py": """
from fastapi import APIRouter
router = APIRouter()
LEAKED = "ghp_1234567890abcdefghij1234567890abcd"

@router.post("/v1/payments")
def create_payment():
    return process_ledger()

def process_ledger():
    sql = "INSERT INTO ledger_entries VALUES (1)"
    return sql
""",
        "fastapi-app/.gitignore": "ignored_dir/\n",
        "fastapi-app/ignored_dir/skip.py": "print('should be skipped')",
    })

    files = parser.extract_zip_files(zbytes)
    paths = [f["file_path"] for f in files]
    assert not any("passwd" in p for p in paths)
    assert not any("skip.py" in p for p in paths)

    routes_file = next(f for f in files if f["file_path"].endswith("routes.py"))
    assert "ghp_" not in routes_file["content"]
    assert "[REDACTED_SECRET]" in routes_file["content"]

    langs, frameworks, deps = parser.detect_frameworks_and_dependencies(files)
    assert "python" in langs
    assert "FastAPI" in frameworks

    analyses = [parser.analyze_file(f) for f in files]
    nodes, edges = neo4j_store.build_graph_elements("repo-py", "acme/fastapi-app", files, analyses, frameworks, deps)
    assert any(n["type"] == "API" and n["label"] == "POST /v1/payments" for n in nodes)
    assert any(n["type"] == "DatabaseTable" and n["label"] == "ledger_entries" for n in nodes)
    assert any(e["type"] == "CALLS" for e in edges)

    chunks = parser.chunk_file("repo-py", routes_file, analyses[paths.index(routes_file["file_path"])], commit_sha="abc123")
    assert len(chunks) >= 1
    assert all(c["repository_id"] == "repo-py" for c in chunks)
    assert all(c["start_line"] >= 1 for c in chunks)


def test_nextjs_typescript_ingestion_and_ignores():
    zbytes = _make_zip({
        "web-app/package.json": '{"dependencies": {"next": "16.0.0", "react": "19.0.0"}}',
        "web-app/node_modules/react/index.js": "module.exports = {}",
        "web-app/package-lock.json": '{"lockfileVersion": 3}',
        "web-app/src/app/api.ts": """
export function fetchDashboard(userId: string) {
  return fetch(`/api/dashboard/${userId}`);
}
""",
        "web-app/src/components/Card.tsx": """
import { fetchDashboard } from '../app/api';
export function DashboardCard() {
  fetchDashboard('1');
  return null;
}
""",
    })

    files = parser.extract_zip_files(zbytes)
    paths = [f["file_path"] for f in files]
    assert not any("node_modules" in p for p in paths)
    assert "package-lock.json" not in paths
    assert "src/app/api.ts" in paths
    assert "src/components/Card.tsx" in paths

    langs, frameworks, _ = parser.detect_frameworks_and_dependencies(files)
    assert "Next.js" in frameworks
    assert "React" in frameworks
    assert any(l in langs for l in ("typescript", "tsx"))


# ── 2. Pinecone per-repository namespace isolation ────────────────────────────


def test_namespace_naming_is_strictly_per_repo():
    ns1 = repo_store.make_namespace("abc111")
    ns2 = repo_store.make_namespace("xyz222")
    assert ns1 == "repo_abc111"
    assert ns2 == "repo_xyz222"
    assert ns1 != ns2


async def test_pinecone_upsert_targets_repo_namespace():
    mock_index = MagicMock()
    chunks = [{
        "chunk_id": "c1",
        "repository_id": "repoA",
        "file_path": "app.py",
        "language": "python",
        "chunk_type": "function",
        "symbol_name": "login",
        "symbol_id": "repoA:app.py:login:1",
        "start_line": 1,
        "end_line": 10,
        "commit_sha": "sha1",
        "content_hash": "h1",
        "text": "def login(): pass",
    }]
    with (
        patch.object(pinecone_store, "is_configured", return_value=True),
        patch.object(pinecone_store, "get_index", new=AsyncMock(return_value=mock_index)),
    ):
        count = await pinecone_store.upsert_chunks("repoA", chunks, [[0.1, 0.2, 0.3]])
    assert count == 1
    mock_index.documents.upsert.assert_called_once()
    assert mock_index.documents.upsert.call_args.kwargs["namespace"] == "repo_repoA"


# ── 3. Query classification & Voice tool authorization ────────────────────────


def test_query_classification():
    assert rag_engine.classify_query("Are there any SQL injection vulnerabilities?") == "security"
    assert rag_engine.classify_query("Trace the execution flow of POST /login") == "execution_flow"
    assert rag_engine.classify_query("What functions call verifyPassword?") == "relationship"
    assert rag_engine.classify_query("Explain the overall architecture and frameworks") == "architecture"
    assert rag_engine.classify_query("What does the README setup guide say?") == "documentation"


async def test_voice_tool_denies_unowned_repository():
    with patch.object(repo_store, "get_repository", new=AsyncMock(return_value=None)):
        res = await voice_tools.execute_voice_tool(
            owner_id="attacker",
            repository_id="victim-repo",
            tool_name="get_file_content",
            arguments={"file_path": "secret.py"},
        )
    assert "error" in res
    assert "denied" in res["error"].lower() or "not found" in res["error"].lower()


async def test_voice_session_returns_browser_fallback_when_realtime_unset():
    repo_doc = {"repository_id": "r1", "name": "acme/api", "architecture_summary": "FastAPI service"}
    with patch.object(voice_tools, "get_codebase_settings") as mock_cfg:
        mock_cfg.return_value = MagicMock(
            azure_openai_realtime_voice="alloy",
            effective_realtime_endpoint="",
            effective_realtime_api_key="",
            azure_openai_realtime_deployment="",
        )
        sess = await voice_tools.create_realtime_voice_session("user-1", repo_doc)
    assert sess["mode"] == "browser_speech"
    assert sess["repository_id"] == "r1"
    assert len(sess["tools"]) == 7
