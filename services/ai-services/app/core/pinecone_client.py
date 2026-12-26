"""
Pinecone client for the RAG memory pipeline (app/core/memory_store.py).

Targets Pinecone Python SDK v10+ (Documents API for schema-based indexes).
Calls are dispatched through asyncio.to_thread so blocking network I/O never
stalls FastAPI's event loop.

get_index() lazily builds one process-wide Pinecone client + Index handle
so TLS setup and index resolution only happen once per process.
"""

from __future__ import annotations

import asyncio
import threading
from typing import Any, Optional

from pinecone import Pinecone, SchemaBuilder

from app.config import get_settings

_client: Optional[Pinecone] = None
_index: Optional[Any] = None
_lock = threading.Lock()


def is_configured() -> bool:
    settings = get_settings()
    api_key = (settings.pinecone_api_key or "").strip()
    target = (settings.pinecone_host or settings.pinecone_index or "").strip()
    return bool(api_key and target)


def get_namespace() -> str:
    return (get_settings().pinecone_namespace or "patchline").strip()


def _build_client() -> Pinecone:
    settings = get_settings()
    api_key = (settings.pinecone_api_key or "").strip()
    if not api_key:
        raise RuntimeError("PINECONE_API_KEY is not configured")
    return Pinecone(api_key=api_key)


def _index_exists(client: Pinecone, index_name: str) -> bool:
    listed = client.indexes.list()
    if hasattr(listed, "names"):
        return index_name in listed.names()
    return any(
        (item.get("name") if isinstance(item, dict) else getattr(item, "name", None)) == index_name
        for item in listed
    )


def _build_schema(dimension: int) -> Any:
    return (
        SchemaBuilder()
        .add_dense_vector_field("values", dimension=dimension, metric="cosine")
        .add_string_field("metadata", store_text=True)
        .add_string_field("scan_id", filterable=True)
        .add_string_field("finding_id", filterable=True)
        .add_string_field("owner_id", filterable=True)
        .add_string_field("has_fix", filterable=True)
        .build()
    )


def _get_index_sync(dimension: Optional[int] = None) -> Any:
    global _client, _index
    if _index is not None:
        return _index
    with _lock:
        if _index is not None:
            return _index
        settings = get_settings()
        if _client is None:
            _client = _build_client()

        host = (settings.pinecone_host or "").strip()
        if host:
            _index = _client.index(host=host)
            return _index

        index_name = (settings.pinecone_index or "").strip()
        if not index_name:
            raise RuntimeError("PINECONE_INDEX or PINECONE_HOST must be configured")

        if not _index_exists(_client, index_name):
            if dimension is None:
                raise RuntimeError(
                    f"Pinecone index '{index_name}' does not exist yet. "
                    "Create a schema-based index in the Pinecone console (vector field 'values', "
                    "metric 'cosine', string field 'metadata') or let the first finding upsert auto-create it."
                )
            _client.indexes.create(
                name=index_name,
                schema=_build_schema(dimension),
                deployment={
                    "deployment_type": "managed",
                    "cloud": (settings.pinecone_cloud or "aws").strip(),
                    "region": (settings.pinecone_region or "us-east-1").strip(),
                },
            )

        _index = _client.index(name=index_name)
    return _index


async def get_index(dimension: Optional[int] = None) -> Any:
    """Returns the (lazily-connected) Pinecone Index handle, optionally
    creating a schema-based managed cosine index on first write when
    `dimension` is provided and PINECONE_HOST is unset."""
    return await asyncio.to_thread(_get_index_sync, dimension)


def reset() -> None:
    """Test-only: drop the cached client/index so the next get_index() call
    rebuilds them against current settings."""
    global _client, _index
    with _lock:
        _client = None
        _index = None
