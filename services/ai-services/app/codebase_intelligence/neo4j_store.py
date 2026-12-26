"""Repository Knowledge Graph store (Neo4j primary + MongoDB graph fallback).

Constructs a deterministic, repository-scoped knowledge graph:
  Node types: Repository, Directory, File, Class, Interface, Function, Method,
              API, DatabaseTable, Framework, Dependency, Configuration, Module
  Relationships: CONTAINS, DEFINES, CALLS, IMPORTS, EXPORTS, USES, IMPLEMENTS,
                 EXTENDS, QUERIES, EXPOSES, DEPENDS_ON, CONFIGURED_BY, INHERITS_FROM

Security & Isolation:
  - Every node and relationship carries `repository_id`.
  - Uses parameterized MERGE statements with deterministic IDs (no duplicates).
  - Read queries are strictly parameterized and repository-scoped — never runs
    arbitrary model-generated Cypher.
  - Persists the same normalized graph to MongoDB (`ci_graph_nodes`/`ci_graph_edges`)
    so graph visualization & traversal remain fast and work even if Neo4j is
    not yet provisioned in local dev.
"""

from __future__ import annotations

import hashlib
from typing import Any, Optional

from app.codebase_intelligence.config import get_codebase_settings
from app.codebase_intelligence.repo_store import COLL_GRAPH_EDGES, COLL_GRAPH_NODES
from app.core.db import get_db
from app.core.logging import get_logger

logger = get_logger()

_neo4j_driver: Optional[Any] = None
_constraints_created = False

ALLOWED_NODE_TYPES = {
    "Repository", "Directory", "File", "Class", "Interface", "Function",
    "Method", "API", "DatabaseTable", "Framework", "Dependency",
    "Configuration", "Module",
}

ALLOWED_REL_TYPES = {
    "CONTAINS", "DEFINES", "CALLS", "IMPORTS", "EXPORTS", "USES",
    "IMPLEMENTS", "EXTENDS", "QUERIES", "EXPOSES", "DEPENDS_ON",
    "CONFIGURED_BY", "INHERITS_FROM",
}


def is_neo4j_configured() -> bool:
    cfg = get_codebase_settings()
    return bool(cfg.neo4j_uri and cfg.neo4j_username and cfg.neo4j_password)


def _det_id(repository_id: str, kind: str, key: str) -> str:
    return f"{repository_id}:{kind}:{hashlib.sha1(key.encode('utf-8')).hexdigest()[:12]}"


async def _get_driver() -> Optional[Any]:
    global _neo4j_driver, _constraints_created
    if not is_neo4j_configured():
        return None
    if _neo4j_driver is None:
        try:
            from neo4j import AsyncGraphDatabase
            cfg = get_codebase_settings()
            _neo4j_driver = AsyncGraphDatabase.driver(
                cfg.neo4j_uri,
                auth=(cfg.neo4j_username, cfg.neo4j_password),
            )
        except Exception as exc:  # noqa: BLE001
            logger.warning("neo4j_driver_init_failed", error=str(exc))
            return None

    if not _constraints_created and _neo4j_driver is not None:
        try:
            cfg = get_codebase_settings()
            async with _neo4j_driver.session(database=cfg.neo4j_database) as session:
                await session.run(
                    "CREATE CONSTRAINT ci_node_id_unique IF NOT EXISTS "
                    "FOR (n:CodeNode) REQUIRE n.node_id IS UNIQUE"
                )
                await session.run(
                    "CREATE INDEX ci_node_repo_idx IF NOT EXISTS "
                    "FOR (n:CodeNode) ON (n.repository_id)"
                )
            _constraints_created = True
        except Exception as exc:  # noqa: BLE001
            logger.warning("neo4j_constraints_skipped", error=str(exc))
    return _neo4j_driver


def build_graph_elements(
    repository_id: str,
    repo_name: str,
    files: list[dict[str, Any]],
    analyses: list[dict[str, Any]],
    frameworks: list[str],
    dependencies: list[str],
) -> tuple[list[dict[str, Any]], list[dict[str, Any]]]:
    """Deterministically build repository-scoped nodes and edges from AST analyses."""
    nodes_by_id: dict[str, dict[str, Any]] = {}
    edges_by_id: dict[str, dict[str, Any]] = {}

    def add_node(node_id: str, node_type: str, label: str, **props: Any) -> str:
        if node_type not in ALLOWED_NODE_TYPES:
            node_type = "Module"
        if node_id not in nodes_by_id:
            nodes_by_id[node_id] = {
                "node_id": node_id,
                "repository_id": repository_id,
                "type": node_type,
                "label": label[:120],
                **{k: v for k, v in props.items() if v is not None},
            }
        return node_id

    def add_edge(source: str, target: str, rel_type: str, **props: Any) -> None:
        if rel_type not in ALLOWED_REL_TYPES or source == target:
            return
        eid = hashlib.sha1(f"{repository_id}|{source}|{rel_type}|{target}".encode("utf-8")).hexdigest()[:16]
        if eid not in edges_by_id:
            edges_by_id[eid] = {
                "edge_id": eid,
                "repository_id": repository_id,
                "source": source,
                "target": target,
                "type": rel_type,
                **{k: v for k, v in props.items() if v is not None},
            }

    repo_nid = add_node(_det_id(repository_id, "Repository", repo_name), "Repository", repo_name)

    for fw in frameworks:
        fw_nid = add_node(_det_id(repository_id, "Framework", fw), "Framework", fw)
        add_edge(repo_nid, fw_nid, "USES")

    for dep in dependencies[:40]:
        dep_nid = add_node(_det_id(repository_id, "Dependency", dep), "Dependency", dep)
        add_edge(repo_nid, dep_nid, "DEPENDS_ON")

    # Track symbol_name -> list of node_ids for cross-file call & inheritance resolution
    symbol_index: dict[str, list[str]] = {}
    file_nid_map: dict[str, str] = {}

    # Pass 1: Directories, Files, Symbols, APIs, DB Tables
    for f, an in zip(files, analyses):
        fp = f["file_path"]
        lang = f["language"]
        parts = fp.split("/")

        parent_nid = repo_nid
        if len(parts) > 1:
            dir_path = "/".join(parts[:-1])
            dir_nid = add_node(_det_id(repository_id, "Directory", dir_path), "Directory", dir_path, file_path=dir_path)
            add_edge(repo_nid, dir_nid, "CONTAINS")
            parent_nid = dir_nid

        file_node_type = "Configuration" if lang in ("json", "yaml", "xml", "toml", "ini", "properties", "dockerfile") else "File"
        file_nid = add_node(
            _det_id(repository_id, file_node_type, fp),
            file_node_type,
            parts[-1],
            file_path=fp,
            language=lang,
            line_count=f.get("line_count", 0),
        )
        file_nid_map[fp] = file_nid
        add_edge(parent_nid, file_nid, "CONFIGURED_BY" if file_node_type == "Configuration" else "CONTAINS")

        for sym in an.get("symbols", []):
            kind = sym.get("kind", "Function")
            if kind not in ("Class", "Interface", "Function", "Method"):
                continue
            sname = sym["name"]
            snid = add_node(
                _det_id(repository_id, kind, f"{fp}:{sname}:{sym['start_line']}"),
                kind,
                sname,
                file_path=fp,
                start_line=sym["start_line"],
                end_line=sym["end_line"],
                language=lang,
            )
            add_edge(file_nid, snid, "DEFINES")
            symbol_index.setdefault(sname, []).append(snid)

        for api in an.get("apis", []):
            api_label = f"{api['method']} {api['path']}"
            anid = add_node(
                _det_id(repository_id, "API", api_label),
                "API",
                api_label,
                method=api["method"],
                path=api["path"],
                file_path=fp,
                start_line=api["line"],
            )
            add_edge(file_nid, anid, "EXPOSES")

        for tbl in an.get("tables", []):
            tnid = add_node(
                _det_id(repository_id, "DatabaseTable", tbl["name"]),
                "DatabaseTable",
                tbl["name"],
                file_path=fp,
                start_line=tbl["line"],
            )
            add_edge(file_nid, tnid, "QUERIES")

    # Pass 2: Imports, Calls, Inheritance
    for f, an in zip(files, analyses):
        fp = f["file_path"]
        file_nid = file_nid_map.get(fp)
        if not file_nid:
            continue

        # Imports -> match other repo files by basename/stem
        for imp in an.get("imports", [])[:40]:
            for other_fp, other_nid in file_nid_map.items():
                if other_fp == fp:
                    continue
                stem = other_fp.rsplit("/", 1)[-1].rsplit(".", 1)[0]
                if len(stem) >= 3 and stem in imp:
                    add_edge(file_nid, other_nid, "IMPORTS")

        # Inheritance
        for inh in an.get("inherits", []):
            child_ids = symbol_index.get(inh["child"], [])
            parent_ids = symbol_index.get(inh["parent"], [])
            for cid in child_ids:
                for pid in parent_ids:
                    add_edge(cid, pid, inh["rel"])

        # Calls (resolved to known symbols in the repo)
        seen_calls = 0
        for call in an.get("calls", []):
            if seen_calls >= 60:
                break
            callee = call["callee"]
            target_ids = symbol_index.get(callee)
            if not target_ids:
                continue
            caller_name = (call.get("caller") or "").split(".")[-1]
            caller_ids = symbol_index.get(caller_name) or [file_nid]
            add_edge(caller_ids[0], target_ids[0], "CALLS", line=call.get("line"))
            seen_calls += 1

    return list(nodes_by_id.values()), list(edges_by_id.values())


async def persist_graph(
    repository_id: str,
    nodes: list[dict[str, Any]],
    edges: list[dict[str, Any]],
) -> dict[str, Any]:
    """Persist repository graph to MongoDB and (when configured) Neo4j."""
    db = get_db()
    await db[COLL_GRAPH_NODES].delete_many({"repository_id": repository_id})
    await db[COLL_GRAPH_EDGES].delete_many({"repository_id": repository_id})

    for i in range(0, len(nodes), 200):
        await db[COLL_GRAPH_NODES].insert_many([dict(n) for n in nodes[i : i + 200]])
    for i in range(0, len(edges), 200):
        await db[COLL_GRAPH_EDGES].insert_many([dict(e) for e in edges[i : i + 200]])

    neo4j_synced = False
    driver = await _get_driver()
    if driver is not None:
        cfg = get_codebase_settings()
        try:
            async with driver.session(database=cfg.neo4j_database) as session:
                # Clear previous graph for this repository only
                await session.run(
                    "MATCH (n:CodeNode {repository_id: $repo_id}) DETACH DELETE n",
                    repo_id=repository_id,
                )
                # Batch MERGE nodes
                for i in range(0, len(nodes), 200):
                    await session.run(
                        """
                        UNWIND $rows AS row
                        MERGE (n:CodeNode {node_id: row.node_id})
                        SET n.repository_id = row.repository_id,
                            n.type = row.type,
                            n.label = row.label,
                            n.file_path = row.file_path,
                            n.start_line = row.start_line,
                            n.end_line = row.end_line,
                            n.language = row.language
                        """,
                        rows=nodes[i : i + 200],
                    )
                # Batch MERGE edges grouped by relationship type (whitelisted)
                by_rel: dict[str, list[dict[str, Any]]] = {}
                for e in edges:
                    if e["type"] in ALLOWED_REL_TYPES:
                        by_rel.setdefault(e["type"], []).append(e)
                for rel_type, rel_rows in by_rel.items():
                    for i in range(0, len(rel_rows), 200):
                        await session.run(
                            f"""
                            UNWIND $rows AS row
                            MATCH (a:CodeNode {{node_id: row.source, repository_id: $repo_id}})
                            MATCH (b:CodeNode {{node_id: row.target, repository_id: $repo_id}})
                            MERGE (a)-[r:{rel_type} {{edge_id: row.edge_id, repository_id: $repo_id}}]->(b)
                            """,
                            rows=rel_rows[i : i + 200],
                            repo_id=repository_id,
                        )
            neo4j_synced = True
            logger.info("neo4j_graph_persisted", repository_id=repository_id, nodes=len(nodes), edges=len(edges))
        except Exception as exc:  # noqa: BLE001
            logger.warning("neo4j_persist_failed_using_mongo_graph", repository_id=repository_id, error=str(exc))

    return {"nodes": len(nodes), "edges": len(edges), "neo4j_synced": neo4j_synced}


async def delete_repository_graph(repository_id: str) -> None:
    db = get_db()
    await db[COLL_GRAPH_NODES].delete_many({"repository_id": repository_id})
    await db[COLL_GRAPH_EDGES].delete_many({"repository_id": repository_id})
    driver = await _get_driver()
    if driver is not None:
        cfg = get_codebase_settings()
        try:
            async with driver.session(database=cfg.neo4j_database) as session:
                await session.run(
                    "MATCH (n:CodeNode {repository_id: $repo_id}) DETACH DELETE n",
                    repo_id=repository_id,
                )
        except Exception as exc:  # noqa: BLE001
            logger.warning("neo4j_delete_failed", repository_id=repository_id, error=str(exc))


# ── Repository-scoped read-only graph queries ────────────────────────────────


async def get_subgraph(
    repository_id: str,
    search: str = "",
    rel_type: Optional[str] = None,
    node_type: Optional[str] = None,
    limit: int = 80,
) -> dict[str, Any]:
    """Return a bounded, searchable subgraph for frontend visualization."""
    db = get_db()
    node_filter: dict[str, Any] = {"repository_id": repository_id}
    if node_type and node_type in ALLOWED_NODE_TYPES:
        node_filter["type"] = node_type
    if search.strip():
        node_filter["$or"] = [
            {"label": {"$regex": search.strip(), "$options": "i"}},
            {"file_path": {"$regex": search.strip(), "$options": "i"}},
        ]

    nodes = [doc async for doc in db[COLL_GRAPH_NODES].find(node_filter, {"_id": 0}).limit(limit)]
    node_ids = {n["node_id"] for n in nodes}

    edge_filter: dict[str, Any] = {"repository_id": repository_id}
    if rel_type and rel_type in ALLOWED_REL_TYPES:
        edge_filter["type"] = rel_type
    if node_ids:
        edge_filter["$or"] = [
            {"source": {"$in": list(node_ids)}},
            {"target": {"$in": list(node_ids)}},
        ]

    edges = [doc async for doc in db[COLL_GRAPH_EDGES].find(edge_filter, {"_id": 0}).limit(limit * 2)]

    # Include neighbor nodes referenced by edges so graph has no dangling links
    missing_ids = ({e["source"] for e in edges} | {e["target"] for e in edges}) - node_ids
    if missing_ids:
        extra = [
            doc async for doc in db[COLL_GRAPH_NODES].find(
                {"repository_id": repository_id, "node_id": {"$in": list(missing_ids)[:60]}},
                {"_id": 0},
            )
        ]
        nodes.extend(extra)
        valid_ids = {n["node_id"] for n in nodes}
        edges = [e for e in edges if e["source"] in valid_ids and e["target"] in valid_ids]

    return {
        "repository_id": repository_id,
        "neo4j_enabled": is_neo4j_configured(),
        "nodes": nodes,
        "edges": edges,
        "total_nodes": await db[COLL_GRAPH_NODES].count_documents({"repository_id": repository_id}),
        "total_edges": await db[COLL_GRAPH_EDGES].count_documents({"repository_id": repository_id}),
    }


async def find_symbols(repository_id: str, name_query: str, limit: int = 12) -> list[dict[str, Any]]:
    db = get_db()
    cursor = db[COLL_GRAPH_NODES].find(
        {
            "repository_id": repository_id,
            "$or": [
                {"label": {"$regex": name_query, "$options": "i"}},
                {"file_path": {"$regex": name_query, "$options": "i"}},
            ],
        },
        {"_id": 0},
    ).limit(limit)
    return [doc async for doc in cursor]


async def trace_relationships(
    repository_id: str,
    symbol_or_entry: str,
    max_depth: int = 2,
    limit: int = 30,
) -> dict[str, Any]:
    """Trace outgoing & incoming relationships (CALLS, IMPORTS, EXPOSES, QUERIES, etc.)."""
    seeds = await find_symbols(repository_id, symbol_or_entry, limit=5)
    if not seeds:
        return {"seeds": [], "nodes": [], "edges": []}

    db = get_db()
    visited = {s["node_id"] for s in seeds}
    frontier = set(visited)
    collected_edges: dict[str, dict[str, Any]] = {}

    for _ in range(max_depth):
        if not frontier:
            break
        cursor = db[COLL_GRAPH_EDGES].find(
            {
                "repository_id": repository_id,
                "$or": [
                    {"source": {"$in": list(frontier)}},
                    {"target": {"$in": list(frontier)}},
                ],
            },
            {"_id": 0},
        ).limit(limit)
        next_frontier: set[str] = set()
        async for e in cursor:
            collected_edges[e["edge_id"]] = e
            for endpoint in (e["source"], e["target"]):
                if endpoint not in visited:
                    visited.add(endpoint)
                    next_frontier.add(endpoint)
        frontier = next_frontier

    nodes = [
        doc async for doc in db[COLL_GRAPH_NODES].find(
            {"repository_id": repository_id, "node_id": {"$in": list(visited)}},
            {"_id": 0},
        )
    ]
    return {"seeds": seeds, "nodes": nodes, "edges": list(collected_edges.values())}
