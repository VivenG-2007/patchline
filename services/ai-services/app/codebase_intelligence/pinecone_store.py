"""Dedicated Pinecone vector store for Codebase Intelligence.

Strictly isolated from PatchLine's security-scanner RAG memory (`app/core/memory_store.py`):
  - Uses its own index (`CODEBASE_PINECONE_INDEX` / `CODEBASE_PINECONE_HOST`)
  - Every repository lives in its own namespace: `repo_<repository_id>`
  - Every search mandates `repository_id` -> `repo_<repository_id>` namespace
  - Deleting a repository purges its entire namespace cleanly
"""

from __future__ import annotations

import asyncio
import json
import threading
from typing import Any, Optional

from app.codebase_intelligence.config import get_codebase_settings
from app.codebase_intelligence.repo_store import make_namespace
from app.core.logging import get_logger

logger = get_logger()

_client: Optional[Any] = None
_index: Optional[Any] = None
_lock = threading.Lock()


def is_configured() -> bool:
    cfg = get_codebase_settings()
    return bool(cfg.effective_pinecone_api_key and (cfg.codebase_pinecone_host or cfg.codebase_pinecone_index))


def _get_index_sync(dimension: Optional[int] = None) -> Any:
    global _client, _index
    if _index is not None:
        return _index
    with _lock:
        if _index is not None:
            return _index
        cfg = get_codebase_settings()
        api_key = cfg.effective_pinecone_api_key
        if not api_key:
            raise RuntimeError("CODEBASE_PINECONE_API_KEY (or PINECONE_API_KEY) is not configured")

        from pinecone import Pinecone

        if _client is None:
            _client = Pinecone(api_key=api_key)

        host = (cfg.codebase_pinecone_host or "").strip()
        if host:
            _index = _client.index(host=host) if hasattr(_client, "index") else _client.Index(host=host)
            return _index

        index_name = (cfg.codebase_pinecone_index or "patchline-codebase-index").strip()
        # Check if index exists; create schema-based index if v10+ SDK
        if hasattr(_client, "indexes"):
            listed = _client.indexes.list()
            names = listed.names() if hasattr(listed, "names") else [
                (i.get("name") if isinstance(i, dict) else getattr(i, "name", None)) for i in listed
            ]
            if index_name not in names:
                if dimension is None:
                    raise RuntimeError(f"Codebase Pinecone index '{index_name}' does not exist yet")
                from pinecone import SchemaBuilder
                # Pinecone v10+ schemas only declare searchable fields (dense_vector / full_text_search).
                # Filterable/metadata fields (metadata, repository_id, file_path, chunk_type) are omitted
                # from the schema and indexed automatically when included in documents.
                schema = (
                    SchemaBuilder()
                    .add_dense_vector_field("values", dimension=dimension, metric="cosine")
                    .build()
                )
                _client.indexes.create(
                    name=index_name,
                    schema=schema,
                    deployment={
                        "deployment_type": "managed",
                        "cloud": cfg.codebase_pinecone_cloud,
                        "region": cfg.codebase_pinecone_region,
                    },
                )
                # Wait briefly for a freshly created index to become ready
                import time
                for _ in range(15):
                    try:
                        desc = _client.indexes.describe(index_name)
                        status_obj = getattr(desc, "status", None)
                        if getattr(status_obj, "ready", False) or (isinstance(status_obj, dict) and status_obj.get("ready")):
                            break
                    except Exception:
                        pass
                    time.sleep(2)
            _index = _client.index(name=index_name)
        else:
            _index = _client.Index(name=index_name)
    return _index


async def get_index(dimension: Optional[int] = None) -> Any:
    return await asyncio.to_thread(_get_index_sync, dimension)


async def upsert_chunks(
    repository_id: str,
    chunks: list[dict[str, Any]],
    vectors: list[list[float]],
    batch_size: int = 50,
) -> int:
    """Batch-upsert repository chunks into namespace `repo_<repository_id>`."""
    if not chunks or not vectors or not is_configured():
        return 0
    namespace = make_namespace(repository_id)
    dim = len(vectors[0])
    index = await get_index(dimension=dim)
    total = 0

    use_docs_api = hasattr(index, "documents")
    for i in range(0, len(chunks), batch_size):
        batch_chunks = chunks[i : i + batch_size]
        batch_vecs = vectors[i : i + batch_size]
        if use_docs_api:
            docs = []
            for ch, vec in zip(batch_chunks, batch_vecs):
                meta = {
                    "repository_id": repository_id,
                    "file_path": ch["file_path"],
                    "language": ch["language"],
                    "chunk_type": ch["chunk_type"],
                    "symbol_name": ch.get("symbol_name", ""),
                    "symbol_id": ch.get("symbol_id", ""),
                    "start_line": ch["start_line"],
                    "end_line": ch["end_line"],
                    "commit_sha": ch.get("commit_sha", ""),
                    "content_hash": ch.get("content_hash", ""),
                    "text": ch["text"][:2000],
                }
                docs.append({
                    "_id": ch["chunk_id"],
                    "values": vec,
                    "metadata": json.dumps(meta, ensure_ascii=False),
                    "repository_id": repository_id,
                    "file_path": ch["file_path"],
                    "chunk_type": ch["chunk_type"],
                })
            try:
                await asyncio.to_thread(index.documents.upsert, namespace=namespace, documents=docs)
            except Exception as exc:
                # Fallback to standard vector upsert if target index is a classic vector index
                logger.warning("codebase_pinecone_docs_upsert_fallback", error=str(exc))
                use_docs_api = False
                vecs = [
                    {
                        "id": ch["chunk_id"],
                        "values": vec,
                        "metadata": {
                            "repository_id": repository_id,
                            "file_path": ch["file_path"],
                            "language": ch["language"],
                            "chunk_type": ch["chunk_type"],
                            "symbol_name": ch.get("symbol_name", ""),
                            "symbol_id": ch.get("symbol_id", ""),
                            "start_line": ch["start_line"],
                            "end_line": ch["end_line"],
                            "commit_sha": ch.get("commit_sha", ""),
                            "content_hash": ch.get("content_hash", ""),
                            "text": ch["text"][:2000],
                        },
                    }
                    for ch, vec in zip(batch_chunks, batch_vecs)
                ]
                await asyncio.to_thread(index.upsert, vectors=vecs, namespace=namespace)
        else:
            vecs = [
                {
                    "id": ch["chunk_id"],
                    "values": vec,
                    "metadata": {
                        "repository_id": repository_id,
                        "file_path": ch["file_path"],
                        "language": ch["language"],
                        "chunk_type": ch["chunk_type"],
                        "symbol_name": ch.get("symbol_name", ""),
                        "symbol_id": ch.get("symbol_id", ""),
                        "start_line": ch["start_line"],
                        "end_line": ch["end_line"],
                        "commit_sha": ch.get("commit_sha", ""),
                        "content_hash": ch.get("content_hash", ""),
                        "text": ch["text"][:2000],
                    },
                }
                for ch, vec in zip(batch_chunks, batch_vecs)
            ]
            await asyncio.to_thread(index.upsert, vectors=vecs, namespace=namespace)
        total += len(batch_chunks)

    logger.info("codebase_pinecone_upserted", repository_id=repository_id, namespace=namespace, count=total)
    return total


def _parse_meta(raw: Any) -> dict[str, Any]:
    if isinstance(raw, dict):
        return raw
    if isinstance(raw, str) and raw.strip():
        try:
            parsed = json.loads(raw)
            if isinstance(parsed, dict):
                return parsed
        except json.JSONDecodeError:
            pass
    return {}


async def search_repository(
    repository_id: str,
    query_vector: list[float],
    top_k: int = 8,
    chunk_types: Optional[list[str]] = None,
) -> list[dict[str, Any]]:
    """Semantic search strictly scoped to `repo_<repository_id>` namespace."""
    if not is_configured():
        return []
    namespace = make_namespace(repository_id)
    try:
        index = await get_index(dimension=len(query_vector))
        matches_out: list[dict[str, Any]] = []

        if hasattr(index, "documents"):
            try:
                from pinecone import DenseVectorQuery
                resp = await asyncio.to_thread(
                    index.documents.search,
                    namespace=namespace,
                    top_k=max(top_k * 2, 16),
                    score_by=[DenseVectorQuery(field="values", values=query_vector)],
                    include_fields=["metadata", "file_path", "chunk_type", "repository_id"],
                )
                raw_matches = resp.get("matches", []) if isinstance(resp, dict) else (getattr(resp, "matches", None) or [])
                for m in raw_matches:
                    meta = _parse_meta(m.get("metadata") if isinstance(m, dict) else getattr(m, "metadata", None))
                    score = float((m.get("score") if isinstance(m, dict) else getattr(m, "score", 0.0)) or 0.0)
                    if meta.get("repository_id") and meta["repository_id"] != repository_id:
                        continue
                    if chunk_types and meta.get("chunk_type") not in chunk_types:
                        continue
                    matches_out.append({**meta, "score": round(score, 4)})
                return matches_out[:top_k]
            except Exception as exc:
                logger.warning("codebase_pinecone_docs_search_fallback", error=str(exc))

        resp = await asyncio.to_thread(
            index.query,
            vector=query_vector,
            top_k=max(top_k * 2, 16),
            include_metadata=True,
            namespace=namespace,
        )
        raw_matches = resp.get("matches", []) if isinstance(resp, dict) else (getattr(resp, "matches", None) or [])
        for m in raw_matches:
            meta = _parse_meta(m.get("metadata") if isinstance(m, dict) else getattr(m, "metadata", None))
            score = float((m.get("score") if isinstance(m, dict) else getattr(m, "score", 0.0)) or 0.0)
            if meta.get("repository_id") and meta["repository_id"] != repository_id:
                continue
            if chunk_types and meta.get("chunk_type") not in chunk_types:
                continue
            matches_out.append({**meta, "score": round(score, 4)})
        return matches_out[:top_k]
    except Exception as exc:  # noqa: BLE001
        logger.warning("codebase_pinecone_search_failed", repository_id=repository_id, error=str(exc))
        return []


async def delete_repository_namespace(repository_id: str) -> None:
    """Purge all vectors for a repository by deleting its dedicated namespace."""
    if not is_configured():
        return
    namespace = make_namespace(repository_id)
    try:
        index = await get_index()
        if hasattr(index, "delete_namespace"):
            await asyncio.to_thread(index.delete_namespace, namespace=namespace)
        elif hasattr(index, "delete"):
            await asyncio.to_thread(index.delete, delete_all=True, namespace=namespace)
        logger.info("codebase_pinecone_namespace_deleted", repository_id=repository_id, namespace=namespace)
    except Exception as exc:  # noqa: BLE001
        logger.warning("codebase_pinecone_delete_failed", repository_id=repository_id, error=str(exc))


def reset() -> None:
    global _client, _index
    with _lock:
        _client = None
        _index = None
