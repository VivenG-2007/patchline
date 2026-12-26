"""Background repository ingestion orchestrator.

Pipeline:
  Download/Extract -> File Discovery & Ignore Rules -> AST/Doc Parsing ->
  Symbol & Relationship Extraction -> Embedding Generation ->
  Pinecone Namespace Indexing -> Neo4j/Mongo Graph Construction ->
  Validation -> READY
"""

from __future__ import annotations

import asyncio
import datetime
import time
from typing import Any, Optional

from app.codebase_intelligence import neo4j_store, parser, pinecone_store, repo_store
from app.core.logging import get_logger
from app.services import embeddings

logger = get_logger()


def _now_iso() -> str:
    return datetime.datetime.now(datetime.timezone.utc).isoformat().replace("+00:00", "Z")


def _build_architecture_summary(
    repo_name: str,
    files: list[dict[str, Any]],
    analyses: list[dict[str, Any]],
    languages: list[str],
    frameworks: list[str],
    dependencies: list[str],
    nodes_count: int,
    edges_count: int,
) -> str:
    apis = [a for an in analyses for a in an.get("apis", [])]
    tables = sorted({t["name"] for an in analyses for t in an.get("tables", [])})
    top_dirs = sorted({f["file_path"].split("/")[0] for f in files if "/" in f["file_path"]})[:10]
    parts = [
        f"Repository `{repo_name}` contains {len(files)} indexed files across {', '.join(languages) or 'mixed languages'}.",
    ]
    if frameworks:
        parts.append(f"Detected frameworks/libraries: {', '.join(frameworks)}.")
    if top_dirs:
        parts.append(f"Top-level directories: {', '.join(top_dirs)}.")
    if apis:
        parts.append(f"Exposes {len(apis)} detected API endpoints.")
    if tables:
        parts.append(f"References {len(tables)} database tables/collections ({', '.join(tables[:8])}).")
    parts.append(f"Knowledge graph contains {nodes_count} nodes and {edges_count} structural relationships.")
    if dependencies:
        parts.append(f"Key dependencies: {', '.join(dependencies[:12])}.")
    return " ".join(parts)


async def run_ingestion_pipeline(
    owner_id: str,
    repository_id: str,
    zip_bytes: Optional[bytes] = None,
    github_token: Optional[str] = None,
) -> None:
    """Execute full ingestion pipeline in the background, updating live progress."""
    started = time.monotonic()
    metrics: dict[str, Any] = {}

    try:
        repo = await repo_store.get_repository(owner_id, repository_id)
        if not repo:
            return

        await repo_store.update_repository(
            repository_id,
            {"status": "indexing", "progress": 5, "stage": "extracting", "error_message": None},
        )

        # 1. Source extraction / download
        commit_sha = repo.get("commit_sha")
        if zip_bytes is not None:
            files = await asyncio.to_thread(parser.extract_zip_files, zip_bytes)
            commit_sha = commit_sha or "zip-upload"
        elif repo.get("source_type") == "github":
            repo_owner = repo.get("repo_owner")
            repo_name = repo.get("repo_name")
            if not repo_owner or not repo_name:
                raise ValueError("GitHub repository requires repo_owner and repo_name")
            files, fetched_sha = await parser.fetch_github_repo_files(
                repo_owner=repo_owner,
                repo_name=repo_name,
                branch=repo.get("default_branch") or "main",
                github_token=github_token,
            )
            commit_sha = fetched_sha or commit_sha
        else:
            # Re-index from previously stored files in MongoDB
            stored_meta = await repo_store.list_repo_files(owner_id, repository_id)
            files = []
            for m in stored_meta:
                full = await repo_store.get_repo_file(owner_id, repository_id, m["file_path"])
                if full:
                    files.append(full)

        if not files:
            raise ValueError("No supported source or documentation files were found in this repository")

        await repo_store.update_repository(
            repository_id,
            {
                "progress": 22,
                "stage": "parsing",
                "file_count": len(files),
                "commit_sha": commit_sha,
            },
        )

        # 2. Store original (secret-redacted) files in MongoDB source-of-truth layer
        await repo_store.upsert_repo_files(owner_id, repository_id, files)

        # 3. Parse symbols, relationships, frameworks, dependencies, and chunks
        t_parse = time.monotonic()
        languages, frameworks, dependencies = await asyncio.to_thread(
            parser.detect_frameworks_and_dependencies, files
        )
        analyses = await asyncio.to_thread(lambda: [parser.analyze_file(f) for f in files])
        all_chunks: list[dict[str, Any]] = []
        for f, an in zip(files, analyses):
            all_chunks.extend(parser.chunk_file(repository_id, f, an, commit_sha=commit_sha))
        metrics["parse_ms"] = int((time.monotonic() - t_parse) * 1000)

        await repo_store.update_repository(
            repository_id,
            {
                "progress": 45,
                "stage": "embedding",
                "languages": languages,
                "frameworks": frameworks,
                "chunk_count": len(all_chunks),
            },
        )

        # 4. Generate embeddings in HTTP batches (32 chunks/request) with retry + live progress
        t_emb = time.monotonic()
        vectors: list[list[float]] = []
        emb_batch_size = 32
        total_chunks = len(all_chunks)
        for start in range(0, total_chunks, emb_batch_size):
            batch_texts = [ch["text"] for ch in all_chunks[start : start + emb_batch_size]]
            batch_vecs = await embeddings.embed_batch(batch_texts, batch_size=emb_batch_size)
            vectors.extend(batch_vecs)
            pct = 45 + int(((start + len(batch_texts)) / max(1, total_chunks)) * 23)
            await repo_store.update_repository(repository_id, {"progress": min(68, pct)})
        metrics["embed_ms"] = int((time.monotonic() - t_emb) * 1000)

        await repo_store.update_repository(
            repository_id,
            {"progress": 68, "stage": "indexing_vectors"},
        )

        # 5. Upsert vectors to dedicated Pinecone namespace (repo_<repository_id>)
        t_pc = time.monotonic()
        indexed_vectors = 0
        if pinecone_store.is_configured() and all_chunks:
            indexed_vectors = await pinecone_store.upsert_chunks(repository_id, all_chunks, vectors)
        metrics["pinecone_ms"] = int((time.monotonic() - t_pc) * 1000)
        metrics["vectors_indexed"] = indexed_vectors

        await repo_store.update_repository(
            repository_id,
            {"progress": 82, "stage": "building_graph"},
        )

        # 6. Build and persist Neo4j / MongoDB knowledge graph
        t_graph = time.monotonic()
        nodes, edges = await asyncio.to_thread(
            neo4j_store.build_graph_elements,
            repository_id,
            repo["name"],
            files,
            analyses,
            frameworks,
            dependencies,
        )
        graph_stats = await neo4j_store.persist_graph(repository_id, nodes, edges)
        metrics["graph_ms"] = int((time.monotonic() - t_graph) * 1000)
        metrics["neo4j_synced"] = graph_stats["neo4j_synced"]

        # 7. Validation & Architecture Summary
        await repo_store.update_repository(
            repository_id,
            {"progress": 95, "stage": "validating"},
        )
        arch_summary = _build_architecture_summary(
            repo["name"], files, analyses, languages, frameworks, dependencies, len(nodes), len(edges)
        )
        metrics["total_ms"] = int((time.monotonic() - started) * 1000)

        await repo_store.update_repository(
            repository_id,
            {
                "status": "ready",
                "progress": 100,
                "stage": "ready",
                "file_count": len(files),
                "chunk_count": len(all_chunks),
                "symbol_count": len(nodes),
                "edge_count": len(edges),
                "languages": languages,
                "frameworks": frameworks,
                "commit_sha": commit_sha,
                "architecture_summary": arch_summary,
                "error_message": None,
                "last_indexed_at": _now_iso(),
                "metrics": metrics,
            },
        )
        logger.info("codebase_ingestion_ready", repository_id=repository_id, metrics=metrics)

    except Exception as exc:  # noqa: BLE001
        logger.warning("codebase_ingestion_failed", repository_id=repository_id, error=str(exc))
        await repo_store.update_repository(
            repository_id,
            {
                "status": "failed",
                "stage": "failed",
                "error_message": str(exc)[:500],
            },
        )
