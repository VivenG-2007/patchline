import json
import sys
import types
from unittest.mock import AsyncMock, MagicMock, patch

import pytest

# Allow running tests against v10 Documents API even in environments that still
# have pinecone 5.x or no pinecone package installed yet.
if "pinecone" not in sys.modules or not hasattr(sys.modules["pinecone"], "SchemaBuilder"):
    _fake_pinecone = types.ModuleType("pinecone")

    class _FakeSchemaBuilder:
        def __init__(self):
            self.fields = {}

        def add_dense_vector_field(self, name, dimension, metric="cosine"):
            self.fields[name] = {"type": "dense_vector", "dimension": dimension, "metric": metric}
            return self

        def add_string_field(self, name, **kwargs):
            self.fields[name] = {"type": "string", **kwargs}
            return self

        def build(self):
            return self.fields

    class _FakeDenseVectorQuery:
        def __init__(self, field, values):
            self.field = field
            self.values = values

    _fake_pinecone.Pinecone = MagicMock()
    _fake_pinecone.SchemaBuilder = _FakeSchemaBuilder
    _fake_pinecone.DenseVectorQuery = _FakeDenseVectorQuery
    sys.modules["pinecone"] = _fake_pinecone

from app.config import Settings
from app.core import memory_store, pinecone_client


def _make_settings(**overrides) -> Settings:
    return Settings(_env_file=None, **overrides)


@pytest.fixture(autouse=True)
def _reset_pinecone():
    pinecone_client.reset()
    yield
    pinecone_client.reset()


# ── pinecone_client tests ─────────────────────────────────────────────────────


def test_is_configured():
    with patch.object(pinecone_client, "get_settings", return_value=_make_settings()):
        assert pinecone_client.is_configured() is False

    with patch.object(
        pinecone_client,
        "get_settings",
        return_value=_make_settings(pinecone_api_key="pcsk_test", pinecone_index="finding-memory"),
    ):
        assert pinecone_client.is_configured() is True


async def test_get_index_uses_direct_host():
    settings = _make_settings(
        pinecone_api_key="pcsk_test",
        pinecone_host="https://finding-memory-abc.svc.pinecone.io",
    )
    mock_pc = MagicMock()
    mock_index = MagicMock()
    mock_pc.index.return_value = mock_index

    with (
        patch.object(pinecone_client, "get_settings", return_value=settings),
        patch.object(pinecone_client, "Pinecone", return_value=mock_pc),
    ):
        idx = await pinecone_client.get_index()
        assert idx is mock_index
        mock_pc.index.assert_called_once_with(host="https://finding-memory-abc.svc.pinecone.io")
        mock_pc.indexes.list.assert_not_called()


async def test_get_index_auto_creates_schema_index_when_dimension_given():
    settings = _make_settings(
        pinecone_api_key="pcsk_test",
        pinecone_index="finding-memory",
        pinecone_cloud="aws",
        pinecone_region="us-east-1",
    )
    mock_pc = MagicMock()
    mock_listed = MagicMock()
    mock_listed.names.return_value = []
    mock_pc.indexes.list.return_value = mock_listed
    mock_index = MagicMock()
    mock_pc.index.return_value = mock_index

    with (
        patch.object(pinecone_client, "get_settings", return_value=settings),
        patch.object(pinecone_client, "Pinecone", return_value=mock_pc),
    ):
        idx = await pinecone_client.get_index(dimension=1024)
        assert idx is mock_index
        mock_pc.indexes.create.assert_called_once()
        kwargs = mock_pc.indexes.create.call_args.kwargs
        assert kwargs["name"] == "finding-memory"
        assert kwargs["schema"]["values"] == {"type": "dense_vector", "dimension": 1024, "metric": "cosine"}
        assert kwargs["schema"]["metadata"] == {"type": "string", "store_text": True}
        assert kwargs["schema"]["has_fix"] == {"type": "string", "filterable": True}
        assert kwargs["deployment"] == {"deployment_type": "managed", "cloud": "aws", "region": "us-east-1"}


async def test_get_index_raises_when_missing_and_no_dimension():
    settings = _make_settings(pinecone_api_key="pcsk_test", pinecone_index="missing-index")
    mock_pc = MagicMock()
    mock_listed = MagicMock()
    mock_listed.names.return_value = []
    mock_pc.indexes.list.return_value = mock_listed

    with (
        patch.object(pinecone_client, "get_settings", return_value=settings),
        patch.object(pinecone_client, "Pinecone", return_value=mock_pc),
    ):
        with pytest.raises(RuntimeError, match="missing-index"):
            await pinecone_client.get_index()


# ── memory_store Documents API tests ──────────────────────────────────────────


async def test_index_finding_upserts_document_with_json_metadata():
    settings = _make_settings(
        rag_memory_enabled=True,
        pinecone_api_key="pcsk_test",
        pinecone_namespace="patchline",
    )
    mock_index = MagicMock()

    with (
        patch.object(memory_store, "get_settings", return_value=settings),
        patch.object(pinecone_client, "get_settings", return_value=settings),
        patch.object(pinecone_client, "get_index", new=AsyncMock(return_value=mock_index)),
        patch.object(memory_store.embeddings, "embed", new=AsyncMock(return_value=[0.1, 0.2, 0.3])),
    ):
        await memory_store.index_finding(
            owner_id="user-1",
            scan_id="scan-1",
            repo="org/repo",
            finding={"id": "f-1", "title": "SQLi", "category": "injection", "severity": "HIGH", "file": "db.py"},
        )

    mock_index.documents.upsert.assert_called_once()
    kwargs = mock_index.documents.upsert.call_args.kwargs
    assert kwargs["namespace"] == "patchline"
    doc = kwargs["documents"][0]
    assert doc["_id"] == "scan-1:f-1"
    assert doc["values"] == [0.1, 0.2, 0.3]
    assert doc["scan_id"] == "scan-1"
    assert doc["finding_id"] == "f-1"
    assert doc["owner_id"] == "user-1"
    assert doc["has_fix"] == "false"
    assert isinstance(doc["metadata"], str)
    parsed = json.loads(doc["metadata"])
    assert parsed["title"] == "SQLi"
    assert parsed["hasFix"] is False


async def test_record_fix_outcome_updates_existing_document():
    settings = _make_settings(rag_memory_enabled=True, pinecone_api_key="pcsk_test")
    mock_index = MagicMock()
    mock_index.documents.fetch.return_value = {
        "documents": {"scan-1:f-1": {"metadata": json.dumps({"ownerId": "user-1", "title": "SQLi"})}}
    }

    with (
        patch.object(memory_store, "get_settings", return_value=settings),
        patch.object(pinecone_client, "get_settings", return_value=settings),
        patch.object(pinecone_client, "get_index", new=AsyncMock(return_value=mock_index)),
    ):
        await memory_store.record_fix_outcome(
            scan_id="scan-1",
            finding_id="f-1",
            summary="Use parameterized queries",
            verified=True,
            method="semgrep_rescan",
        )

    mock_index.documents.update.assert_called_once()
    kwargs = mock_index.documents.update.call_args.kwargs
    assert kwargs["namespace"] == "patchline"
    doc = kwargs["documents"][0]
    assert doc["_id"] == "scan-1:f-1"
    assert doc["has_fix"] == "true"
    parsed = json.loads(doc["metadata"])
    assert parsed["title"] == "SQLi"
    assert parsed["hasFix"] is True
    assert parsed["fixSummary"] == "Use parameterized queries"
    assert parsed["fixVerified"] is True
    mock_index.documents.upsert.assert_not_called()


async def test_record_fix_outcome_upserts_when_missing():
    settings = _make_settings(rag_memory_enabled=True, pinecone_api_key="pcsk_test")
    mock_index = MagicMock()
    mock_index.documents.fetch.return_value = {"documents": {}}

    with (
        patch.object(memory_store, "get_settings", return_value=settings),
        patch.object(pinecone_client, "get_settings", return_value=settings),
        patch.object(pinecone_client, "get_index", new=AsyncMock(return_value=mock_index)),
        patch.object(memory_store.embeddings, "embed", new=AsyncMock(return_value=[0.5, 0.5])),
    ):
        await memory_store.record_fix_outcome(
            scan_id="scan-2",
            finding_id="f-2",
            summary="Escape HTML output",
            verified=False,
            method="ai_verify",
            finding={"id": "f-2", "title": "XSS", "file": "view.tsx"},
            owner_id="user-2",
            repo="org/web",
        )

    mock_index.documents.upsert.assert_called_once()
    doc = mock_index.documents.upsert.call_args.kwargs["documents"][0]
    assert doc["_id"] == "scan-2:f-2"
    assert doc["has_fix"] == "true"
    parsed = json.loads(doc["metadata"])
    assert parsed["hasFix"] is True
    assert parsed["title"] == "XSS"


async def test_retrieve_similar_owner_scoped_and_threshold():
    settings = _make_settings(
        rag_memory_enabled=True,
        embedding_provider="azure_openai",
        pinecone_api_key="pcsk_test",
    )
    mock_index = MagicMock()
    mock_index.documents.search.return_value = {
        "matches": [
            {
                "score": 0.88,
                "metadata": json.dumps(
                    {
                        "ownerId": "user-1",
                        "scanId": "scan-1",
                        "findingId": "f-1",
                        "repo": "org/repo",
                        "title": "SQL Injection",
                        "hasFix": True,
                        "fixSummary": "Parameterized query",
                        "fixVerified": True,
                    }
                ),
            },
            {
                "score": 0.15,
                "metadata": json.dumps(
                    {
                        "scanId": "scan-9",
                        "findingId": "f-9",
                        "title": "Unrelated",
                        "hasFix": True,
                        "fixSummary": "Something else",
                        "fixVerified": True,
                    }
                ),
            },
        ]
    }

    with (
        patch.object(memory_store, "get_settings", return_value=settings),
        patch.object(pinecone_client, "get_settings", return_value=settings),
        patch.object(pinecone_client, "get_index", new=AsyncMock(return_value=mock_index)),
        patch.object(memory_store.embeddings, "embed", new=AsyncMock(return_value=[0.1, 0.2])),
    ):
        results = await memory_store.retrieve_similar("user-1", {"id": "f-new", "title": "SQLi"}, top_k=3)

    assert len(results) == 1
    assert results[0]["source"] == "owner"
    assert results[0]["similarity"] == 0.88
    assert results[0]["fixSummary"] == "Parameterized query"


async def test_retrieve_similar_falls_back_to_community():
    settings = _make_settings(
        rag_memory_enabled=True,
        embedding_provider="azure_openai",
        pinecone_api_key="pcsk_test",
    )
    mock_index = MagicMock()
    mock_index.documents.search.return_value = {
        "matches": [
            {
                "score": 0.72,
                "metadata": json.dumps(
                    {
                        "ownerId": "other-user",
                        "scanId": "scan-comm",
                        "findingId": "f-comm",
                        "repo": "other/repo",
                        "title": "Command Injection",
                        "hasFix": True,
                        "fixSummary": "Use subprocess list args",
                        "fixVerified": True,
                    }
                ),
            }
        ]
    }

    with (
        patch.object(memory_store, "get_settings", return_value=settings),
        patch.object(pinecone_client, "get_settings", return_value=settings),
        patch.object(pinecone_client, "get_index", new=AsyncMock(return_value=mock_index)),
        patch.object(memory_store.embeddings, "embed", new=AsyncMock(return_value=[0.1, 0.2])),
    ):
        results = await memory_store.retrieve_similar("user-1", {"id": "f-new", "title": "CMDi"}, top_k=3)

    assert len(results) == 1
    assert results[0]["source"] == "community"
    assert results[0]["findingId"] == "f-comm"
