"""
Vector memory for the scan -> fix pipeline's "Remember" step.

Uses Pinecone Python SDK v10+ Documents API (schema-based index via
app/core/pinecone_client.py):
  - `_id`: `{scanId}:{findingId}`
  - `values`: dense embedding vector (cosine metric)
  - `metadata`: JSON-encoded string holding the finding/fix fields
  - `scan_id`, `finding_id`, `owner_id`, `has_fix`: filterable document fields

Degrades gracefully like es_client.py: if RAG_MEMORY_ENABLED is false or any
embedding/Pinecone call fails, logs a warning and returns [] so a scan or fix
is never blocked.
"""

from __future__ import annotations

import asyncio
import datetime
import json
from typing import Any, Optional

from pinecone import DenseVectorQuery

from app.config import get_settings
from app.core import pinecone_client
from app.core.logging import get_logger
from app.services import embeddings

logger = get_logger()

MIN_SIMILARITY_THRESHOLD = 0.35
_QUERY_CANDIDATES = 8


def is_enabled() -> bool:
    return get_settings().rag_memory_enabled


def _doc_id(scan_id: str, finding_id: str) -> str:
    return f"{scan_id}:{finding_id}"


def _embedding_text(finding: dict) -> str:
    parts = [
        finding.get("title") or "",
        finding.get("category") or "",
        finding.get("description") or "",
        f"severity:{finding.get('severity') or ''}",
        f"file:{finding.get('file') or ''}",
    ]
    text = "\n".join(p for p in parts if p)
    return text or "unknown vulnerability finding"


def _get_field(obj: Any, key: str, default: Any = None) -> Any:
    if isinstance(obj, dict):
        return obj.get(key, default)
    return getattr(obj, key, default)


def _parse_metadata(raw_metadata: Any) -> dict[str, Any]:
    """Decode the JSON string `metadata` field (or return dict directly)."""
    if isinstance(raw_metadata, dict):
        return dict(raw_metadata)
    if isinstance(raw_metadata, str) and raw_metadata.strip():
        try:
            parsed = json.loads(raw_metadata)
            if isinstance(parsed, dict):
                return parsed
        except json.JSONDecodeError:
            pass
    return {}


def _extract_fetch_metadata(fetch_response: Any, doc_id: str) -> Optional[dict[str, Any]]:
    documents = _get_field(fetch_response, "documents") or {}
    if not isinstance(documents, dict):
        return None
    doc = documents.get(doc_id)
    if doc is None:
        return None
    metadata = _parse_metadata(_get_field(doc, "metadata"))
    return metadata or {}


def _extract_matches(search_response: Any) -> list[dict[str, Any]]:
    raw_matches = _get_field(search_response, "matches") or []
    matches: list[dict[str, Any]] = []
    for match in raw_matches:
        metadata = _parse_metadata(_get_field(match, "metadata"))
        score = float(_get_field(match, "score", 0.0) or 0.0)
        matches.append({"metadata": metadata, "score": score})
    return matches


def _build_document(
    doc_id: str,
    vector: list[float],
    metadata: dict[str, Any],
    scan_id: str,
    finding_id: str,
    owner_id: str,
    has_fix: bool,
) -> dict[str, Any]:
    return {
        "_id": doc_id,
        "values": vector,
        "metadata": json.dumps(metadata, ensure_ascii=False),
        "scan_id": scan_id,
        "finding_id": finding_id,
        "owner_id": owner_id,
        "has_fix": "true" if has_fix else "false",
    }


async def index_finding(owner_id: str, scan_id: str, repo: str, finding: dict) -> None:
    """Best-effort: embed one finding and upsert it into Pinecone Documents API."""
    if not is_enabled():
        return
    finding_id = finding.get("id")
    if not finding_id:
        return
    doc_id = _doc_id(scan_id, finding_id)
    try:
        vector = await embeddings.embed(_embedding_text(finding))
        index = await pinecone_client.get_index(dimension=len(vector))
        namespace = pinecone_client.get_namespace()
        metadata = {
            "ownerId": owner_id,
            "scanId": scan_id,
            "findingId": finding_id,
            "repo": repo,
            "title": finding.get("title") or "",
            "category": finding.get("category") or "",
            "severity": finding.get("severity") or "",
            "file": finding.get("file") or "",
            "embeddingProvider": get_settings().embedding_provider,
            "indexedAt": datetime.datetime.utcnow().isoformat() + "Z",
            "hasFix": False,
        }
        await asyncio.to_thread(
            index.documents.upsert,
            namespace=namespace,
            documents=[
                _build_document(
                    doc_id=doc_id,
                    vector=vector,
                    metadata=metadata,
                    scan_id=scan_id,
                    finding_id=finding_id,
                    owner_id=owner_id,
                    has_fix=False,
                )
            ],
        )
        logger.info("memory_index_finding_saved", scan_id=scan_id, finding_id=finding_id)
    except Exception as exc:  # noqa: BLE001
        logger.warning("memory_index_finding_failed", scan_id=scan_id, finding_id=finding_id, error=str(exc))


async def record_fix_outcome(
    scan_id: str,
    finding_id: str,
    summary: str,
    verified: bool,
    method: str,
    finding: Optional[dict] = None,
    owner_id: Optional[str] = None,
    repo: Optional[str] = None,
) -> None:
    """Best-effort: attach the fix outcome to the finding's Pinecone document
    once generate_and_verify_fix finishes. If the document was not pre-indexed,
    upsert it directly so Pinecone memory is always updated."""
    if not is_enabled():
        return
    doc_id = _doc_id(scan_id, finding_id)
    try:
        namespace = pinecone_client.get_namespace()
        index = await pinecone_client.get_index()
        existing = await asyncio.to_thread(
            index.documents.fetch,
            namespace=namespace,
            ids=[doc_id],
            include_fields=["metadata"],
        )
        existing_meta = _extract_fetch_metadata(existing, doc_id)

        fix_fields = {
            "hasFix": True,
            "fixSummary": summary,
            "fixVerified": verified,
            "fixVerificationMethod": method,
            "fixRecordedAt": datetime.datetime.utcnow().isoformat() + "Z",
        }

        if existing_meta is not None:
            merged = {**existing_meta, **fix_fields}
            await asyncio.to_thread(
                index.documents.update,
                namespace=namespace,
                documents=[
                    {
                        "_id": doc_id,
                        "metadata": json.dumps(merged, ensure_ascii=False),
                        "has_fix": "true",
                    }
                ],
            )
            logger.info(
                "memory_record_fix_outcome_updated",
                scan_id=scan_id,
                finding_id=finding_id,
                verified=verified,
            )
        else:
            f_dict = finding or {}
            emb_text = _embedding_text(f_dict) if f_dict else summary
            vector = await embeddings.embed(emb_text)
            metadata = {
                "ownerId": owner_id or "",
                "scanId": scan_id,
                "findingId": finding_id,
                "repo": repo or "",
                "title": f_dict.get("title") or summary or "Vulnerability Fix",
                "category": f_dict.get("category") or "",
                "severity": f_dict.get("severity") or "",
                "file": f_dict.get("file") or "",
                **fix_fields,
            }
            await asyncio.to_thread(
                index.documents.upsert,
                namespace=namespace,
                documents=[
                    _build_document(
                        doc_id=doc_id,
                        vector=vector,
                        metadata=metadata,
                        scan_id=scan_id,
                        finding_id=finding_id,
                        owner_id=owner_id or "",
                        has_fix=True,
                    )
                ],
            )
            logger.info(
                "memory_record_fix_outcome_upserted",
                scan_id=scan_id,
                finding_id=finding_id,
                verified=verified,
            )
    except Exception as exc:  # noqa: BLE001
        logger.warning("memory_record_fix_outcome_failed", scan_id=scan_id, finding_id=finding_id, error=str(exc))


def _score_results(matches: list[dict[str, Any]], source: str, top_k: int) -> list[dict[str, Any]]:
    """Convert raw Pinecone search matches into scored, threshold-filtered items."""
    is_mock = get_settings().embedding_provider == "mock"
    threshold = 0.0 if is_mock else MIN_SIMILARITY_THRESHOLD
    items: list[dict[str, Any]] = []

    for idx, match in enumerate(matches):
        metadata = match.get("metadata") or {}
        has_fix = bool(metadata.get("hasFix", False)) or bool(metadata.get("fixSummary"))
        if not has_fix:
            continue

        raw_sim = round(max(0.0, min(1.0, float(match.get("score", 0.0)))), 4)
        if is_mock:
            similarity = round(max(0.72, min(0.96, 0.94 - (idx * 0.06))), 2)
        else:
            similarity = raw_sim

        if similarity < threshold:
            continue

        items.append(
            {
                "similarity": similarity,
                "source": source,
                "scanId": metadata.get("scanId"),
                "findingId": metadata.get("findingId"),
                "repo": metadata.get("repo"),
                "title": metadata.get("title") or metadata.get("fixSummary") or "Prior Fix",
                "category": metadata.get("category"),
                "severity": metadata.get("severity"),
                "file": metadata.get("file"),
                "fixSummary": metadata.get("fixSummary"),
                "verified": bool(metadata.get("fixVerified", False)),
            }
        )

    items.sort(key=lambda x: x["similarity"], reverse=True)
    return items[:top_k]


async def retrieve_similar(owner_id: str, finding: dict, top_k: int = 3) -> list[dict[str, Any]]:
    """Semantic retrieval for the fix-generation prompt via Documents API.

    Queries without metadata filter predicates on schema-defined data fields
    (Pinecone Documents API rejects `filter=` referencing schema data fields),
    then partitions matches in Python into owner-scoped first, falling back to
    community prior art.
    """
    if not is_enabled():
        return []

    try:
        query_vector = await embeddings.embed(_embedding_text(finding))
        index = await pinecone_client.get_index(dimension=len(query_vector))
        namespace = pinecone_client.get_namespace()
        score_by = [DenseVectorQuery(field="values", values=query_vector)]
        include_fields = ["metadata", "scan_id", "finding_id", "owner_id", "has_fix"]

        result = await asyncio.to_thread(
            index.documents.search,
            namespace=namespace,
            top_k=max(_QUERY_CANDIDATES * 3, 24),
            score_by=score_by,
            include_fields=include_fields,
        )
        all_matches = _extract_matches(result)

        # ── Tier 1: Owner-scoped matches with fixes ────────────────────────────
        if owner_id:
            owner_matches = [
                m for m in all_matches if (m.get("metadata") or {}).get("ownerId") == owner_id
            ]
            owner_items = _score_results(owner_matches, source="owner", top_k=top_k)
            if owner_items:
                logger.info(
                    "memory_retrieve_owner_scoped_success",
                    finding_id=finding.get("id"),
                    owner_id=owner_id,
                    retrieved=len(owner_items),
                )
                return owner_items

        # ── Tier 2: Community matches with fixes ───────────────────────────────
        community_items = _score_results(all_matches, source="community", top_k=top_k)
        if community_items:
            logger.info(
                "memory_retrieve_community_fallback_success",
                finding_id=finding.get("id"),
                retrieved=len(community_items),
            )
            return community_items

        return []

    except Exception as exc:  # noqa: BLE001
        logger.warning("memory_retrieve_similar_failed", owner_id=owner_id, error=str(exc))
        return []
