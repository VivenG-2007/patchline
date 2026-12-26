"""Isolated configuration for Codebase Intelligence.

Reads dedicated env vars (CODEBASE_PINECONE_*, NEO4J_*, AZURE_OPENAI_REALTIME_*)
without altering any existing PatchLine security-scanner settings.
"""

from __future__ import annotations

from functools import lru_cache
from typing import Optional

from pydantic_settings import BaseSettings, SettingsConfigDict

from app.config import get_settings as get_base_settings


class CodebaseSettings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    # Dedicated Pinecone index for Codebase Intelligence (namespace-per-repo: repo_<id>)
    codebase_pinecone_api_key: Optional[str] = None
    codebase_pinecone_index: str = "patchline-codebase-index"
    codebase_pinecone_host: Optional[str] = None
    codebase_pinecone_cloud: str = "aws"
    codebase_pinecone_region: str = "us-east-1"

    # Dedicated Neo4j knowledge graph
    neo4j_uri: Optional[str] = None
    neo4j_username: Optional[str] = None
    neo4j_password: Optional[str] = None
    neo4j_database: str = "neo4j"

    # Azure OpenAI GPT Realtime (WebRTC voice agent)
    azure_openai_realtime_endpoint: Optional[str] = None
    azure_openai_realtime_api_key: Optional[str] = None
    azure_openai_realtime_deployment: Optional[str] = None
    azure_openai_realtime_api_version: str = "2025-04-01-preview"
    azure_openai_realtime_voice: str = "alloy"

    # Ingestion safety limits
    codebase_max_zip_bytes: int = 50 * 1024 * 1024  # 50 MB
    codebase_max_file_bytes: int = 512 * 1024       # 512 KB per source file
    codebase_max_files: int = 1000
    codebase_chunk_lines: int = 80
    codebase_chunk_overlap: int = 15

    @property
    def effective_pinecone_api_key(self) -> Optional[str]:
        base = get_base_settings()
        return (self.codebase_pinecone_api_key or base.pinecone_api_key or "").strip() or None

    @property
    def effective_realtime_endpoint(self) -> Optional[str]:
        base = get_base_settings()
        return (self.azure_openai_realtime_endpoint or base.azure_openai_endpoint or "").strip() or None

    @property
    def effective_realtime_api_key(self) -> Optional[str]:
        base = get_base_settings()
        return (
            self.azure_openai_realtime_api_key
            or base.azure_openai_api_key
            or base.ai_api_key
            or ""
        ).strip() or None


@lru_cache
def get_codebase_settings() -> CodebaseSettings:
    return CodebaseSettings()
