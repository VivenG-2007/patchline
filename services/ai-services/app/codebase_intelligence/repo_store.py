"""MongoDB persistence for Codebase Intelligence.

Uses completely separate collections (ci_repositories, ci_files, ci_conversations,
ci_graph_nodes, ci_graph_edges) so existing PatchLine collections are untouched.
Every read/write enforces owner_id + repository_id isolation.
"""

from __future__ import annotations

import datetime
import time
import uuid
from typing import Any, Optional

from app.core.db import get_db
from app.core.logging import get_logger

logger = get_logger()

COLL_REPOS = "ci_repositories"
COLL_FILES = "ci_files"
COLL_CONVERSATIONS = "ci_conversations"
COLL_GRAPH_NODES = "ci_graph_nodes"
COLL_GRAPH_EDGES = "ci_graph_edges"

_indexes_ensured = False
_REPO_CACHE: dict[tuple[str, str], tuple[float, dict[str, Any]]] = {}
_REPO_CACHE_TTL = 45.0


def _now_iso() -> str:
    return datetime.datetime.now(datetime.timezone.utc).isoformat().replace("+00:00", "Z")


def make_namespace(repository_id: str) -> str:
    return f"repo_{repository_id}"


async def ensure_ci_indexes() -> None:
    global _indexes_ensured
    if _indexes_ensured:
        return
    try:
        db = get_db()
        await db[COLL_REPOS].create_index("repository_id", unique=True)
        await db[COLL_REPOS].create_index([("owner_id", 1), ("created_at", -1)])
        await db[COLL_FILES].create_index([("repository_id", 1), ("file_path", 1)], unique=True)
        await db[COLL_FILES].create_index([("owner_id", 1), ("repository_id", 1)])
        await db[COLL_CONVERSATIONS].create_index("conversation_id", unique=True)
        await db[COLL_CONVERSATIONS].create_index([("owner_id", 1), ("repository_id", 1), ("updated_at", -1)])
        await db[COLL_GRAPH_NODES].create_index([("repository_id", 1), ("node_id", 1)], unique=True)
        await db[COLL_GRAPH_NODES].create_index([("repository_id", 1), ("type", 1)])
        await db[COLL_GRAPH_EDGES].create_index([("repository_id", 1), ("edge_id", 1)], unique=True)
        await db[COLL_GRAPH_EDGES].create_index([("repository_id", 1), ("source", 1)])
        await db[COLL_GRAPH_EDGES].create_index([("repository_id", 1), ("target", 1)])
        _indexes_ensured = True
    except Exception as exc:  # noqa: BLE001
        logger.warning("ci_indexes_setup_skipped", error=str(exc))


async def create_repository(
    owner_id: str,
    name: str,
    source_type: str,
    github_url: Optional[str] = None,
    repo_owner: Optional[str] = None,
    repo_name: Optional[str] = None,
    default_branch: str = "main",
) -> dict[str, Any]:
    await ensure_ci_indexes()
    repo_id = uuid.uuid4().hex[:12]
    doc: dict[str, Any] = {
        "repository_id": repo_id,
        "owner_id": owner_id,
        "name": name,
        "source_type": source_type,
        "github_url": github_url,
        "repo_owner": repo_owner,
        "repo_name": repo_name,
        "default_branch": default_branch or "main",
        "commit_sha": None,
        "languages": [],
        "frameworks": [],
        "file_count": 0,
        "chunk_count": 0,
        "symbol_count": 0,
        "edge_count": 0,
        "status": "queued",
        "progress": 0,
        "stage": "queued",
        "error_message": None,
        "pinecone_namespace": make_namespace(repo_id),
        "architecture_summary": None,
        "metrics": {},
        "created_at": _now_iso(),
        "last_indexed_at": None,
    }
    db = get_db()
    await db[COLL_REPOS].insert_one(dict(doc))
    return doc


async def list_repositories(owner_id: str) -> list[dict[str, Any]]:
    await ensure_ci_indexes()
    db = get_db()
    cursor = db[COLL_REPOS].find({"owner_id": owner_id}, {"_id": 0}).sort("created_at", -1)
    return [doc async for doc in cursor]


async def get_repository(owner_id: str, repository_id: str) -> Optional[dict[str, Any]]:
    cached = _REPO_CACHE.get((owner_id, repository_id))
    if cached and (time.monotonic() - cached[0]) < _REPO_CACHE_TTL and cached[1].get("status") == "ready":
        return cached[1]
    await ensure_ci_indexes()
    db = get_db()
    doc = await db[COLL_REPOS].find_one(
        {"owner_id": owner_id, "repository_id": repository_id},
        {"_id": 0},
    )
    if doc and doc.get("status") == "ready":
        _REPO_CACHE[(owner_id, repository_id)] = (time.monotonic(), doc)
    return doc


async def update_repository(repository_id: str, patch: dict[str, Any]) -> None:
    for key in [k for k in _REPO_CACHE if k[1] == repository_id]:
        _REPO_CACHE.pop(key, None)
    db = get_db()
    await db[COLL_REPOS].update_one({"repository_id": repository_id}, {"$set": patch})


async def delete_repository_records(owner_id: str, repository_id: str) -> bool:
    _REPO_CACHE.pop((owner_id, repository_id), None)
    db = get_db()
    res = await db[COLL_REPOS].delete_one({"owner_id": owner_id, "repository_id": repository_id})
    if res.deleted_count == 0:
        return False
    await db[COLL_FILES].delete_many({"repository_id": repository_id})
    await db[COLL_CONVERSATIONS].delete_many({"owner_id": owner_id, "repository_id": repository_id})
    await db[COLL_GRAPH_NODES].delete_many({"repository_id": repository_id})
    await db[COLL_GRAPH_EDGES].delete_many({"repository_id": repository_id})
    return True


# ── File storage (source of truth for line-exact retrieval) ──────────────────


async def upsert_repo_files(owner_id: str, repository_id: str, files: list[dict[str, Any]]) -> None:
    db = get_db()
    await db[COLL_FILES].delete_many({"repository_id": repository_id})
    if not files:
        return
    docs = [
        {
            "owner_id": owner_id,
            "repository_id": repository_id,
            "file_path": f["file_path"],
            "language": f.get("language", "text"),
            "size_bytes": f.get("size_bytes", 0),
            "line_count": f.get("line_count", 0),
            "content_hash": f.get("content_hash", ""),
            "content": f.get("content", ""),
            "updated_at": _now_iso(),
        }
        for f in files
    ]
    # Batch insert in chunks of 100 to stay well under Mongo 16MB BSON limit
    for i in range(0, len(docs), 100):
        await db[COLL_FILES].insert_many(docs[i : i + 100])


async def list_repo_files(owner_id: str, repository_id: str) -> list[dict[str, Any]]:
    db = get_db()
    cursor = db[COLL_FILES].find(
        {"owner_id": owner_id, "repository_id": repository_id},
        {"_id": 0, "content": 0},
    ).sort("file_path", 1)
    return [doc async for doc in cursor]


async def get_repo_file(owner_id: str, repository_id: str, file_path: str) -> Optional[dict[str, Any]]:
    db = get_db()
    norm = file_path.replace("\\", "/").lstrip("/")
    return await db[COLL_FILES].find_one(
        {"owner_id": owner_id, "repository_id": repository_id, "file_path": norm},
        {"_id": 0},
    )


async def get_existing_file_hashes(repository_id: str) -> dict[str, str]:
    db = get_db()
    cursor = db[COLL_FILES].find(
        {"repository_id": repository_id},
        {"_id": 0, "file_path": 1, "content_hash": 1},
    )
    return {doc["file_path"]: doc.get("content_hash", "") async for doc in cursor}


# ── Conversations (scoped to owner + repository) ─────────────────────────────


async def append_conversation_turn(
    owner_id: str,
    repository_id: str,
    conversation_id: Optional[str],
    user_message: str,
    assistant_payload: dict[str, Any],
) -> str:
    db = get_db()
    now = _now_iso()
    conv_id = conversation_id or f"conv-{uuid.uuid4().hex[:10]}"
    turn = {
        "id": f"turn-{uuid.uuid4().hex[:8]}",
        "timestamp": now,
        "question": user_message,
        "answer": assistant_payload.get("answer", ""),
        "query_type": assistant_payload.get("query_type", "conceptual"),
        "claims": assistant_payload.get("claims", []),
        "steps": assistant_payload.get("steps", []),
        "sources": assistant_payload.get("sources", []),
    }
    existing = await db[COLL_CONVERSATIONS].find_one(
        {"conversation_id": conv_id, "owner_id": owner_id, "repository_id": repository_id}
    )
    if existing:
        await db[COLL_CONVERSATIONS].update_one(
            {"conversation_id": conv_id},
            {"$push": {"turns": turn}, "$set": {"updated_at": now}},
        )
    else:
        await db[COLL_CONVERSATIONS].insert_one(
            {
                "conversation_id": conv_id,
                "owner_id": owner_id,
                "repository_id": repository_id,
                "title": user_message[:90],
                "turns": [turn],
                "created_at": now,
                "updated_at": now,
            }
        )
    return conv_id


async def list_conversations(owner_id: str, repository_id: Optional[str] = None) -> list[dict[str, Any]]:
    db = get_db()
    query: dict[str, Any] = {"owner_id": owner_id}
    if repository_id:
        query["repository_id"] = repository_id
    cursor = db[COLL_CONVERSATIONS].find(query, {"_id": 0}).sort("updated_at", -1).limit(50)
    items = []
    async for doc in cursor:
        turns = doc.get("turns") or []
        items.append(
            {
                "conversation_id": doc["conversation_id"],
                "repository_id": doc["repository_id"],
                "title": doc.get("title", "Conversation"),
                "message_count": len(turns) * 2,
                "updated_at": doc.get("updated_at"),
                "created_at": doc.get("created_at"),
            }
        )
    return items


async def get_conversation(owner_id: str, conversation_id: str) -> Optional[dict[str, Any]]:
    db = get_db()
    return await db[COLL_CONVERSATIONS].find_one(
        {"owner_id": owner_id, "conversation_id": conversation_id},
        {"_id": 0},
    )
