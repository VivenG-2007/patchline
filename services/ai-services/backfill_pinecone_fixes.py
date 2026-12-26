"""
backfill_pinecone_fixes.py
==========================
One-off script to backfill missing fix outcomes into the Pinecone RAG memory
index from MongoDB scan_history.

Usage:
  Run from the services/ai-services/ directory with a populated .env:

      python backfill_pinecone_fixes.py [--dry-run]
"""

from __future__ import annotations

import argparse
import asyncio
import sys
from typing import Optional

from dotenv import load_dotenv

load_dotenv()

from app.config import get_settings
from app.core import db, memory_store, pinecone_client
from app.core.logging import get_logger

logger = get_logger()


async def _pinecone_vector_exists(index, doc_id: str, namespace: str) -> Optional[dict]:
    """Return existing metadata dict if the Pinecone document exists, else None."""
    result = await asyncio.to_thread(
        index.documents.fetch,
        namespace=namespace,
        ids=[doc_id],
        include_fields=["metadata"],
    )
    return memory_store._extract_fetch_metadata(result, doc_id)


async def backfill(dry_run: bool = False) -> None:
    settings = get_settings()

    if not memory_store.is_enabled():
        print("RAG_MEMORY_ENABLED is not true — nothing to backfill.", flush=True)
        sys.exit(0)

    if not settings.pinecone_api_key:
        print("PINECONE_API_KEY is not set — cannot connect to Pinecone.", flush=True)
        sys.exit(1)

    database = db.get_db()
    index = await pinecone_client.get_index()
    namespace = pinecone_client.get_namespace()

    print(f"{'[DRY RUN] ' if dry_run else ''}Scanning MongoDB scan_history for missing Pinecone fix outcomes...\n")

    total_scans = 0
    total_fixes_found = 0
    total_skipped_already_ok = 0
    total_backfilled = 0
    total_errors = 0

    cursor = database.scan_history.find({}, {"_id": 0})
    async for scan_doc in cursor:
        total_scans += 1
        scan_id: str = scan_doc.get("scanId", "")
        owner_id: str = scan_doc.get("ownerId", "")
        repo: str = scan_doc.get("repo", "")
        findings: list[dict] = scan_doc.get("findings", []) or []
        fixes: dict = scan_doc.get("fixes", {}) or {}
        finding_by_id = {f.get("id"): f for f in findings if f.get("id")}

        for finding_id, fix_data in fixes.items():
            summary: Optional[str] = fix_data.get("summary")
            if not summary:
                continue

            total_fixes_found += 1
            verified: bool = bool(fix_data.get("verified", False))
            method: str = fix_data.get("verificationMethod") or "unknown"
            finding: dict = finding_by_id.get(finding_id, {})
            doc_id = memory_store._doc_id(scan_id, finding_id)

            try:
                existing = await _pinecone_vector_exists(index, doc_id, namespace)
            except Exception as exc:
                logger.warning("backfill_pinecone_check_failed", doc_id=doc_id, error=str(exc))
                total_errors += 1
                continue

            if existing and existing.get("hasFix"):
                total_skipped_already_ok += 1
                continue

            status = "UPDATE (vector exists, hasFix=False)" if existing else "INSERT (vector missing)"
            print(
                f"  [{status}] scanId={scan_id} findingId={finding_id} "
                f"verified={verified} method={method}",
                flush=True,
            )

            if not dry_run:
                try:
                    await memory_store.record_fix_outcome(
                        scan_id=scan_id,
                        finding_id=finding_id,
                        summary=summary,
                        verified=verified,
                        method=method,
                        finding=finding if finding else None,
                        owner_id=owner_id if owner_id else None,
                        repo=repo if repo else None,
                    )
                    total_backfilled += 1
                except Exception as exc:
                    logger.warning("backfill_record_fix_failed", doc_id=doc_id, error=str(exc))
                    total_errors += 1
            else:
                total_backfilled += 1

    print(f"\n{'[DRY RUN] ' if dry_run else ''}Backfill complete.")
    print(f"  Scans scanned   : {total_scans}")
    print(f"  Fixes found     : {total_fixes_found}")
    print(f"  Already correct : {total_skipped_already_ok}")
    print(f"  {'Would backfill' if dry_run else 'Backfilled'} : {total_backfilled}")
    print(f"  Errors          : {total_errors}")


def main() -> None:
    parser = argparse.ArgumentParser(
        description="Backfill missing Pinecone fix outcomes from MongoDB scan_history."
    )
    parser.add_argument(
        "--dry-run",
        action="store_true",
        help="Print what would be written without touching Pinecone.",
    )
    args = parser.parse_args()
    asyncio.run(backfill(dry_run=args.dry_run))


if __name__ == "__main__":
    main()
