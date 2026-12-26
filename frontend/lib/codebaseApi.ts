import { mainApi } from './api';

export type CodebaseRepoStatus = 'queued' | 'indexing' | 'ready' | 'failed';
export type CodebaseRepoSource = 'github' | 'zip';

export interface CodebaseRepo {
  repository_id: string;
  owner_id: string;
  name: string;
  source_type: CodebaseRepoSource;
  github_url?: string | null;
  repo_owner?: string | null;
  repo_name?: string | null;
  default_branch: string;
  commit_sha?: string | null;
  languages: string[];
  frameworks: string[];
  file_count: number;
  chunk_count: number;
  symbol_count: number;
  edge_count: number;
  status: CodebaseRepoStatus;
  progress: number;
  stage: string;
  error_message?: string | null;
  pinecone_namespace: string;
  architecture_summary?: string | null;
  created_at: string;
  last_indexed_at?: string | null;
  metrics?: Record<string, unknown>;
}

export interface ClaimItem {
  label: string;
  confidence: 'confirmed' | 'inferred';
}

export interface CallFlowStep {
  step: number;
  symbol: string;
  detail: string;
  confidence: 'confirmed' | 'inferred';
}

export interface SourceCitation {
  file_path: string;
  start_line?: number | null;
  end_line?: number | null;
  symbol_name?: string | null;
  snippet?: string | null;
  label: string;
}

export interface ChatTurn {
  id: string;
  timestamp: string;
  question: string;
  answer: string;
  query_type: string;
  claims: ClaimItem[];
  steps: CallFlowStep[];
  sources: SourceCitation[];
}

export interface ConversationSummary {
  conversation_id: string;
  repository_id: string;
  title: string;
  message_count: number;
  updated_at: string;
}

export interface GraphNode {
  node_id: string;
  repository_id: string;
  type: string;
  label: string;
  file_path?: string;
  start_line?: number;
  end_line?: number;
  language?: string;
}

export interface GraphEdge {
  edge_id: string;
  repository_id: string;
  source: string;
  target: string;
  type: string;
}

export interface GraphResponse {
  repository_id: string;
  neo4j_enabled: boolean;
  nodes: GraphNode[];
  edges: GraphEdge[];
  total_nodes: number;
  total_edges: number;
}

export interface RepoFileMeta {
  file_path: string;
  language: string;
  size_bytes: number;
  line_count: number;
  content_hash: string;
}

export interface RepoFileFull extends RepoFileMeta {
  content: string;
}

export interface VoiceSessionResponse {
  mode: 'azure_webrtc' | 'browser_speech';
  repository_id: string;
  repository_name: string;
  voice: string;
  client_secret?: string;
  webrtc_url?: string;
  expires_at?: number;
  reason?: string;
  tools: Array<Record<string, unknown>>;
}

export const codebaseApi = {
  listRepositories: () =>
    mainApi.get<{ repositories: CodebaseRepo[]; total: number }>('/api/codebase/repositories'),

  createRepository: (payload: {
    name: string;
    source_type: CodebaseRepoSource;
    github_url?: string;
    repo_owner?: string;
    repo_name?: string;
    default_branch?: string;
    auto_index?: boolean;
  }) => mainApi.post<{ repository: CodebaseRepo }>('/api/codebase/repositories', payload),

  deleteRepository: (repositoryId: string) =>
    mainApi.delete(`/api/codebase/repositories/${encodeURIComponent(repositoryId)}`),

  uploadZip: (repositoryId: string, file: File) => {
    const form = new FormData();
    form.append('file', file);
    return mainApi.post(`/api/codebase/repositories/${encodeURIComponent(repositoryId)}/upload`, form, {
      headers: { 'content-type': 'multipart/form-data' },
    });
  },

  triggerReindex: (repositoryId: string) =>
    mainApi.post(`/api/codebase/repositories/${encodeURIComponent(repositoryId)}/index`),

  getIndexStatus: (repositoryId: string) =>
    mainApi.get(`/api/codebase/repositories/${encodeURIComponent(repositoryId)}/index-status`),

  getGraph: (
    repositoryId: string,
    params?: { search?: string; rel_type?: string; node_type?: string; limit?: number }
  ) =>
    mainApi.get<GraphResponse>(`/api/codebase/repositories/${encodeURIComponent(repositoryId)}/graph`, {
      params,
    }),

  listFiles: (repositoryId: string) =>
    mainApi.get<{ files: RepoFileMeta[]; total: number }>(
      `/api/codebase/repositories/${encodeURIComponent(repositoryId)}/files`
    ),

  getFileContent: (repositoryId: string, path: string) =>
    mainApi.get<{ file: RepoFileFull }>(
      `/api/codebase/repositories/${encodeURIComponent(repositoryId)}/files`,
      { params: { path } }
    ),

  getArchitecture: (repositoryId: string) =>
    mainApi.get(`/api/codebase/repositories/${encodeURIComponent(repositoryId)}/architecture`),

  chat: (payload: {
    repository_id: string;
    message: string;
    conversation_id?: string | null;
    voice_mode?: boolean;
  }) => mainApi.post('/api/codebase/chat', payload),

  listConversations: (repositoryId: string) =>
    mainApi.get<{ conversations: ConversationSummary[] }>('/api/codebase/conversations', {
      params: { repository_id: repositoryId },
    }),

  getConversation: (conversationId: string) =>
    mainApi.get<{ conversation: { conversation_id: string; repository_id: string; turns: ChatTurn[] } }>(
      `/api/codebase/conversations/${encodeURIComponent(conversationId)}`
    ),

  createVoiceSession: (payload: { repository_id: string; conversation_id?: string | null; voice?: string }) =>
    mainApi.post<VoiceSessionResponse>('/api/codebase/voice/session', payload),

  runVoiceTool: (payload: { repository_id: string; tool_name: string; arguments: Record<string, unknown> }) =>
    mainApi.post('/api/codebase/voice/tool', payload),
};
