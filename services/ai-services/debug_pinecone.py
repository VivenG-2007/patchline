"""
Pinecone + Embedding pipeline diagnostic script.

Run from services/ai-services:
    python debug_pinecone.py

Tests each step independently so you can see exactly where any failure is.
"""

import asyncio
import hashlib
import math
import os
import struct
import sys

from dotenv import load_dotenv

load_dotenv()


def ok(msg):
    print(f"  [OK] {msg}")


def fail(msg):
    print(f"  [FAIL] {msg}")


def warn(msg):
    print(f"  [WARN] {msg}")


def section(title):
    print(f"\n{'-' * 60}\n  {title}\n{'-' * 60}")


section("1 - Environment variables")

endpoint = os.getenv("AZURE_OPENAI_ENDPOINT", "")
api_key = os.getenv("AZURE_OPENAI_API_KEY", "")
emb_dep = os.getenv("AZURE_OPENAI_EMBEDDING_DEPLOYMENT", "")
api_ver = os.getenv("AZURE_OPENAI_API_VERSION", "2024-12-01-preview")
emb_prov = os.getenv("EMBEDDING_PROVIDER", "mock")
rag_on = os.getenv("RAG_MEMORY_ENABLED", "false").lower()
pc_key = os.getenv("PINECONE_API_KEY", "")
pc_index = os.getenv("PINECONE_INDEX", "finding-memory")
pc_host = os.getenv("PINECONE_HOST", "")
pc_ns = os.getenv("PINECONE_NAMESPACE", "")

print(f"  EMBEDDING_PROVIDER            = {emb_prov!r}")
print(f"  RAG_MEMORY_ENABLED            = {rag_on!r}")
print(f"  AZURE_OPENAI_ENDPOINT         = {endpoint!r}")
print(f"  AZURE_OPENAI_EMBEDDING_DEPLOY = {emb_dep!r}")
print(f"  AZURE_OPENAI_API_VERSION      = {api_ver!r}")
print(f"  AZURE_OPENAI_API_KEY          = {'SET (' + api_key[:8] + '...)' if api_key else 'NOT SET'}")
print(f"  PINECONE_API_KEY              = {'SET (' + pc_key[:8] + '...)' if pc_key else 'NOT SET'}")
print(f"  PINECONE_INDEX                = {pc_index!r}")
print(f"  PINECONE_HOST                 = {pc_host!r}")
print(f"  PINECONE_NAMESPACE            = {pc_ns!r}")

errors = []
if emb_prov != "azure_openai":
    warn(f"EMBEDDING_PROVIDER={emb_prov!r} - must be 'azure_openai' to use real vectors")
if rag_on != "true":
    fail("RAG_MEMORY_ENABLED is not 'true' - indexing is disabled!")
    errors.append("rag_off")
if not endpoint:
    fail("AZURE_OPENAI_ENDPOINT is not set")
    errors.append("no_endpoint")
if not api_key:
    fail("AZURE_OPENAI_API_KEY is not set")
    errors.append("no_api_key")
if not emb_dep:
    fail("AZURE_OPENAI_EMBEDDING_DEPLOYMENT is not set")
    errors.append("no_emb_dep")
if not pc_key:
    fail("PINECONE_API_KEY is not set")
    errors.append("no_pinecone_key")

if "rag_off" in errors:
    print("\n  [STOP] RAG is disabled - nothing will ever be indexed. Fix and re-run.")
    sys.exit(1)

section("2 - Azure OpenAI embedding call")


async def test_embedding():
    import httpx

    base = endpoint.rstrip("/")
    for suffix in ("/openai/v1/responses", "/openai/v1", "/openai/deployments"):
        if base.endswith(suffix):
            base = base[: -len(suffix)].rstrip("/")
            break

    url = f"{base}/openai/deployments/{emb_dep}/embeddings?api-version={api_ver}"
    print(f"  POST {url}")

    async with httpx.AsyncClient(timeout=30.0) as client:
        resp = await client.post(
            url,
            headers={"api-key": api_key, "Content-Type": "application/json"},
            json={"input": "SQL injection vulnerability in db.query"},
        )

    if resp.status_code >= 400:
        fail(f"HTTP {resp.status_code}: {resp.text[:400]}")
        return None

    data = resp.json()
    vec = data["data"][0]["embedding"]
    ok(f"Got embedding vector: {len(vec)} dimensions")
    return vec


vector = None
if "no_endpoint" in errors or "no_api_key" in errors or "no_emb_dep" in errors:
    warn("Skipping - missing env vars above")
else:
    try:
        vector = asyncio.run(test_embedding())
    except Exception as exc:
        fail(f"Exception: {exc}")

section("3 - Pinecone connectivity")

index_handle = None
if "no_pinecone_key" in errors:
    warn("Skipping - PINECONE_API_KEY not set")
else:
    try:
        from app.core import pinecone_client

        dim = len(vector) if vector else None
        index_handle = asyncio.run(pinecone_client.get_index(dimension=dim))
        stats = index_handle.describe_index_stats()
        total = stats.get("total_vector_count", 0) if isinstance(stats, dict) else getattr(stats, "total_vector_count", 0)
        ok(f"Connected to Pinecone index '{pc_index}' (total_vector_count={total})")
    except Exception as exc:
        fail(f"Pinecone connection failed: {exc}")

section("4 - Test upsert -> query round-trip")


async def test_roundtrip():
    if index_handle is None:
        warn("Skipping - no Pinecone index handle (step 3 failed)")
        return
    if vector is None:
        warn("No real embedding vector (step 2 failed) - using mock 256-dim vector for Pinecone test")
        v = []
        while len(v) < 256:
            d = hashlib.sha256(f"test|{len(v)}".encode()).digest()
            for i in range(0, len(d) - 7, 8):
                (val,) = struct.unpack_from(">Q", d, i)
                v.append((val / 0xFFFFFFFFFFFFFFFF) * 2 - 1)
        norm = math.sqrt(sum(x * x for x in v)) or 1.0
        test_vec = [x / norm for x in v[:256]]
    else:
        test_vec = vector

    test_id = "debug_diagnostic_test_entry"
    print(f"  Upserting test document (id={test_id!r}) ...")
    try:
        import json
        index_handle.documents.upsert(
            namespace=pc_ns or "patchline",
            documents=[
                {
                    "_id": test_id,
                    "values": test_vec,
                    "metadata": json.dumps(
                        {
                            "ownerId": "debug",
                            "scanId": "debug-scan",
                            "findingId": "debug-finding",
                            "repo": "debug/repo",
                            "title": "SQL Injection test",
                            "category": "injection",
                            "severity": "high",
                            "file": "db.js",
                            "hasFix": False,
                            "embeddingProvider": emb_prov,
                            "indexedAt": "2024-01-01T00:00:00Z",
                        },
                        ensure_ascii=False,
                    ),
                    "scan_id": "debug-scan",
                    "finding_id": "debug-finding",
                    "owner_id": "debug",
                    "has_fix": "false",
                }
            ],
        )
        ok("Upsert succeeded - Pinecone write is working")
    except Exception as exc:
        fail(f"Upsert failed: {exc}")
        return

    print("  Searching back ...")
    try:
        import json
        from pinecone import DenseVectorQuery
        result = index_handle.documents.search(
            namespace=pc_ns or "patchline",
            top_k=1,
            score_by=[DenseVectorQuery(field="values", values=test_vec)],
            include_fields=["metadata", "scan_id", "finding_id"],
        )
        matches = result.get("matches", []) if isinstance(result, dict) else getattr(result, "matches", [])
        if matches:
            top = matches[0]
            raw_meta = top.get("metadata", {}) if isinstance(top, dict) else getattr(top, "metadata", {})
            meta = json.loads(raw_meta) if isinstance(raw_meta, str) else (raw_meta or {})
            score = top.get("score", 0.0) if isinstance(top, dict) else getattr(top, "score", 0.0)
            ok(f"Search returned: {meta.get('title')!r} (score={score:.4f})")
        else:
            warn("Search returned no matches yet (Pinecone indexing is eventually consistent)")
    except Exception as exc:
        fail(f"Search failed: {exc}")

    try:
        index_handle.documents.delete(namespace=pc_ns or "patchline", ids=[test_id])
        ok("Cleaned up test document")
    except Exception:
        warn("Could not delete test document - remove it manually from the Pinecone console")


asyncio.run(test_roundtrip())

section("Summary / next steps")
print("  Done.")
