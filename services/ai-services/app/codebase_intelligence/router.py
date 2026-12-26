"""FastAPI router for PatchLine Codebase Intelligence (`/api/codebase/*`).

Completely isolated from existing PatchLine security-scanner endpoints.
Every route requires JWT authentication (`require_auth`) and enforces
per-user + per-repository ownership isolation.
"""

from __future__ import annotations

import asyncio
import re
from typing import Any, Optional

from fastapi import APIRouter, BackgroundTasks, Depends, File, Header, HTTPException, Query, UploadFile, status

from app.codebase_intelligence import ingestion, neo4j_store, pinecone_store, rag_engine, repo_store, voice_tools
from app.codebase_intelligence.schemas import (
    ChatRequest,
    CreateRepositoryRequest,
    VoiceSessionRequest,
    VoiceToolCallRequest,
)
from app.core.security import CurrentUser, require_auth

router = APIRouter(prefix="/api/codebase", tags=["codebase-intelligence"])


def _parse_github_url(url: Optional[str]) -> tuple[Optional[str], Optional[str]]:
    if not url:
        return None, None
    m = re.search(r"github\.com[:/]([^/\s]+)/([^/\s.#?]+)", url.strip())
    if not m:
        return None, None
    owner = m.group(1)
    repo = m.group(2).removesuffix(".git")
    return owner, repo


async def _require_owned_repo(owner_id: str, repository_id: str) -> dict[str, Any]:
    repo = await repo_store.get_repository(owner_id, repository_id)
    if not repo:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Repository not found")
    return repo


# ── Repository Management ─────────────────────────────────────────────────────


@router.post("/repositories", status_code=status.HTTP_201_CREATED)
async def create_repository(
    payload: CreateRepositoryRequest,
    background_tasks: BackgroundTasks,
    user: CurrentUser = Depends(require_auth),
    x_github_token: Optional[str] = Header(default=None),
) -> dict[str, Any]:
    repo_owner = payload.repo_owner
    repo_name = payload.repo_name
    if payload.source_type == "github" and (not repo_owner or not repo_name):
        parsed_owner, parsed_name = _parse_github_url(payload.github_url)
        repo_owner = repo_owner or parsed_owner
        repo_name = repo_name or parsed_name
        if not repo_owner or not repo_name:
            # Allow "owner/repo" in name field
            if "/" in payload.name:
                parts = payload.name.split("/", 1)
                repo_owner, repo_name = parts[0].strip(), parts[1].strip()

    if payload.source_type == "github" and (not repo_owner or not repo_name):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Provide a valid GitHub URL or owner/repo name",
        )

    display_name = payload.name.strip() or (f"{repo_owner}/{repo_name}" if repo_owner and repo_name else "repository")
    repo = await repo_store.create_repository(
        owner_id=user.id,
        name=display_name,
        source_type=payload.source_type,
        github_url=payload.github_url or (f"https://github.com/{repo_owner}/{repo_name}" if repo_owner and repo_name else None),
        repo_owner=repo_owner,
        repo_name=repo_name,
        default_branch=payload.default_branch or "main",
    )

    if payload.source_type == "github" and payload.auto_index:
        background_tasks.add_task(
            ingestion.run_ingestion_pipeline,
            owner_id=user.id,
            repository_id=repo["repository_id"],
            github_token=x_github_token,
        )

    return {"repository": repo}


@router.get("/repositories")
async def list_repositories(user: CurrentUser = Depends(require_auth)) -> dict[str, Any]:
    repos = await repo_store.list_repositories(user.id)
    return {"repositories": repos, "total": len(repos)}


@router.get("/repositories/{repository_id}")
async def get_repository(
    repository_id: str,
    user: CurrentUser = Depends(require_auth),
) -> dict[str, Any]:
    repo = await _require_owned_repo(user.id, repository_id)
    return {"repository": repo}


@router.delete("/repositories/{repository_id}")
async def delete_repository(
    repository_id: str,
    user: CurrentUser = Depends(require_auth),
) -> dict[str, Any]:
    await _require_owned_repo(user.id, repository_id)
    # Clean up Pinecone namespace, Neo4j graph, and MongoDB records in parallel
    await asyncio.gather(
        pinecone_store.delete_repository_namespace(repository_id),
        neo4j_store.delete_repository_graph(repository_id),
    )
    deleted = await repo_store.delete_repository_records(user.id, repository_id)
    return {"deleted": deleted, "repository_id": repository_id}


# ── Upload & Ingestion ────────────────────────────────────────────────────────


@router.post("/repositories/{repository_id}/upload")
async def upload_repository_zip(
    repository_id: str,
    background_tasks: BackgroundTasks,
    file: UploadFile = File(...),
    user: CurrentUser = Depends(require_auth),
) -> dict[str, Any]:
    repo = await _require_owned_repo(user.id, repository_id)
    filename = (file.filename or "").lower()
    if not filename.endswith(".zip"):
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Only .zip archives are supported")
    zip_bytes = await file.read()
    if not zip_bytes:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Uploaded ZIP file is empty")

    await repo_store.update_repository(
        repository_id,
        {"status": "indexing", "progress": 2, "stage": "queued", "error_message": None},
    )
    background_tasks.add_task(
        ingestion.run_ingestion_pipeline,
        owner_id=user.id,
        repository_id=repository_id,
        zip_bytes=zip_bytes,
    )
    return {"repository_id": repo["repository_id"], "status": "indexing", "stage": "queued"}


@router.post("/repositories/{repository_id}/index")
async def trigger_reindex(
    repository_id: str,
    background_tasks: BackgroundTasks,
    user: CurrentUser = Depends(require_auth),
    x_github_token: Optional[str] = Header(default=None),
) -> dict[str, Any]:
    await _require_owned_repo(user.id, repository_id)
    await repo_store.update_repository(
        repository_id,
        {"status": "indexing", "progress": 2, "stage": "queued", "error_message": None},
    )
    background_tasks.add_task(
        ingestion.run_ingestion_pipeline,
        owner_id=user.id,
        repository_id=repository_id,
        github_token=x_github_token,
    )
    return {"repository_id": repository_id, "status": "indexing", "stage": "queued"}


@router.get("/repositories/{repository_id}/index-status")
async def get_index_status(
    repository_id: str,
    user: CurrentUser = Depends(require_auth),
) -> dict[str, Any]:
    repo = await _require_owned_repo(user.id, repository_id)
    return {
        "repository_id": repo["repository_id"],
        "status": repo.get("status", "queued"),
        "progress": repo.get("progress", 0),
        "stage": repo.get("stage", "queued"),
        "file_count": repo.get("file_count", 0),
        "chunk_count": repo.get("chunk_count", 0),
        "symbol_count": repo.get("symbol_count", 0),
        "edge_count": repo.get("edge_count", 0),
        "commit_sha": repo.get("commit_sha"),
        "error_message": repo.get("error_message"),
        "last_indexed_at": repo.get("last_indexed_at"),
        "metrics": repo.get("metrics") or {},
    }


# ── Graph, Files & Architecture ───────────────────────────────────────────────


@router.get("/repositories/{repository_id}/graph")
async def get_repository_graph(
    repository_id: str,
    search: str = Query("", description="Search node label or file path"),
    rel_type: Optional[str] = Query(None, description="Filter by relationship type"),
    node_type: Optional[str] = Query(None, description="Filter by node type"),
    limit: int = Query(80, ge=5, le=250),
    user: CurrentUser = Depends(require_auth),
) -> dict[str, Any]:
    await _require_owned_repo(user.id, repository_id)
    return await neo4j_store.get_subgraph(
        repository_id=repository_id,
        search=search,
        rel_type=rel_type,
        node_type=node_type,
        limit=limit,
    )


@router.get("/repositories/{repository_id}/files")
async def list_repository_files(
    repository_id: str,
    path: Optional[str] = Query(None, description="If provided, return file content for this path"),
    user: CurrentUser = Depends(require_auth),
) -> dict[str, Any]:
    await _require_owned_repo(user.id, repository_id)
    if path:
        fdoc = await repo_store.get_repo_file(user.id, repository_id, path)
        if not fdoc:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="File not found")
        return {"file": fdoc}
    files = await repo_store.list_repo_files(user.id, repository_id)
    return {"files": files, "total": len(files)}


@router.get("/repositories/{repository_id}/architecture")
async def get_repository_architecture(
    repository_id: str,
    user: CurrentUser = Depends(require_auth),
) -> dict[str, Any]:
    repo = await _require_owned_repo(user.id, repository_id)
    graph = await neo4j_store.get_subgraph(repository_id, limit=60)
    apis = [n for n in graph["nodes"] if n.get("type") == "API"]
    tables = [n for n in graph["nodes"] if n.get("type") == "DatabaseTable"]
    return {
        "repository_id": repository_id,
        "name": repo["name"],
        "summary": repo.get("architecture_summary") or "Repository has not been indexed yet.",
        "languages": repo.get("languages") or [],
        "frameworks": repo.get("frameworks") or [],
        "file_count": repo.get("file_count", 0),
        "symbol_count": repo.get("symbol_count", 0),
        "edge_count": repo.get("edge_count", 0),
        "apis": apis[:25],
        "tables": tables[:25],
        "pinecone_namespace": repo.get("pinecone_namespace"),
        "neo4j_enabled": neo4j_store.is_neo4j_configured(),
    }


# ── Hybrid Graph RAG Chat & Conversations ────────────────────────────────────


@router.post("/chat")
async def chat_with_codebase(
    payload: ChatRequest,
    user: CurrentUser = Depends(require_auth),
) -> dict[str, Any]:
    repo = await _require_owned_repo(user.id, payload.repository_id)
    if repo.get("status") != "ready":
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"Repository is currently '{repo.get('status')}' — wait until indexing is ready.",
        )
    return await rag_engine.answer_question(
        owner_id=user.id,
        repo_doc=repo,
        question=payload.message,
        conversation_id=payload.conversation_id,
        voice_mode=payload.voice_mode,
    )


@router.get("/conversations")
async def list_conversations(
    repository_id: Optional[str] = Query(None),
    user: CurrentUser = Depends(require_auth),
) -> dict[str, Any]:
    if repository_id:
        await _require_owned_repo(user.id, repository_id)
    items = await repo_store.list_conversations(user.id, repository_id=repository_id)
    return {"conversations": items}


@router.get("/conversations/{conversation_id}")
async def get_conversation(
    conversation_id: str,
    user: CurrentUser = Depends(require_auth),
) -> dict[str, Any]:
    conv = await repo_store.get_conversation(user.id, conversation_id)
    if not conv:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Conversation not found")
    return {"conversation": conv}


# ── Realtime Voice Session & Tool Execution ──────────────────────────────────


@router.post("/voice/session")
async def create_voice_session(
    payload: VoiceSessionRequest,
    user: CurrentUser = Depends(require_auth),
) -> dict[str, Any]:
    repo = await _require_owned_repo(user.id, payload.repository_id)
    if repo.get("status") != "ready":
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"Repository is currently '{repo.get('status')}' — wait until indexing is ready.",
        )
    return await voice_tools.create_realtime_voice_session(
        owner_id=user.id,
        repo_doc=repo,
        voice=payload.voice,
    )


@router.post("/voice/tool")
async def run_voice_tool(
    payload: VoiceToolCallRequest,
    user: CurrentUser = Depends(require_auth),
) -> dict[str, Any]:
    await _require_owned_repo(user.id, payload.repository_id)
    result = await voice_tools.execute_voice_tool(
        owner_id=user.id,
        repository_id=payload.repository_id,
        tool_name=payload.tool_name,
        arguments=payload.arguments,
    )
    return {"tool_name": payload.tool_name, "result": result}
