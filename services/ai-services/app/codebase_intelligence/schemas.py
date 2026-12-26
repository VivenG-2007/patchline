"""Pydantic schemas for PatchLine Codebase Intelligence."""

from __future__ import annotations

from typing import Any, Literal, Optional
from pydantic import BaseModel, Field


RepoSourceType = Literal["github", "zip"]
RepoStatusType = Literal["queued", "indexing", "ready", "failed"]


class CreateRepositoryRequest(BaseModel):
    name: str = Field(..., min_length=1, max_length=200)
    source_type: RepoSourceType = "github"
    github_url: Optional[str] = Field(default=None, max_length=500)
    repo_owner: Optional[str] = Field(default=None, max_length=120)
    repo_name: Optional[str] = Field(default=None, max_length=120)
    default_branch: str = Field(default="main", max_length=120)
    auto_index: bool = True


class RepositoryResponse(BaseModel):
    repository_id: str
    owner_id: str
    name: str
    source_type: RepoSourceType
    github_url: Optional[str] = None
    repo_owner: Optional[str] = None
    repo_name: Optional[str] = None
    default_branch: str = "main"
    commit_sha: Optional[str] = None
    languages: list[str] = Field(default_factory=list)
    frameworks: list[str] = Field(default_factory=list)
    file_count: int = 0
    chunk_count: int = 0
    symbol_count: int = 0
    edge_count: int = 0
    status: RepoStatusType = "queued"
    progress: int = 0
    stage: str = "queued"
    error_message: Optional[str] = None
    pinecone_namespace: str
    architecture_summary: Optional[str] = None
    created_at: str
    last_indexed_at: Optional[str] = None


class IndexStatusResponse(BaseModel):
    repository_id: str
    status: RepoStatusType
    progress: int
    stage: str
    file_count: int = 0
    chunk_count: int = 0
    symbol_count: int = 0
    edge_count: int = 0
    commit_sha: Optional[str] = None
    error_message: Optional[str] = None
    last_indexed_at: Optional[str] = None
    metrics: dict[str, Any] = Field(default_factory=dict)


class ClaimItem(BaseModel):
    label: str
    confidence: Literal["confirmed", "inferred"]


class CallFlowStep(BaseModel):
    step: int
    symbol: str
    detail: str
    confidence: Literal["confirmed", "inferred"]


class SourceCitation(BaseModel):
    file_path: str
    start_line: Optional[int] = None
    end_line: Optional[int] = None
    symbol_name: Optional[str] = None
    snippet: Optional[str] = None
    label: str


class ChatRequest(BaseModel):
    repository_id: str = Field(..., min_length=1)
    message: str = Field(..., min_length=1, max_length=4000)
    conversation_id: Optional[str] = None
    voice_mode: bool = False


class ChatResponse(BaseModel):
    conversation_id: str
    repository_id: str
    query_type: str
    answer: str
    claims: list[ClaimItem] = Field(default_factory=list)
    steps: list[CallFlowStep] = Field(default_factory=list)
    sources: list[SourceCitation] = Field(default_factory=list)
    retrieval_stats: dict[str, Any] = Field(default_factory=dict)


class VoiceSessionRequest(BaseModel):
    repository_id: str = Field(..., min_length=1)
    conversation_id: Optional[str] = None
    voice: Optional[str] = None


class VoiceToolCallRequest(BaseModel):
    repository_id: str = Field(..., min_length=1)
    tool_name: str = Field(..., min_length=1)
    arguments: dict[str, Any] = Field(default_factory=dict)
