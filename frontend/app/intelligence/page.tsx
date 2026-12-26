'use client';

import React, { useCallback, useEffect, useState } from 'react';
import ProtectedShell from '@/components/ProtectedShell';
import RepoSidebarPanel from '@/components/intelligence/RepoSidebarPanel';
import AddRepoModal from '@/components/intelligence/AddRepoModal';
import ChatScreen from '@/components/intelligence/ChatScreen';
import GraphView from '@/components/intelligence/GraphView';
import VoiceSessionView from '@/components/intelligence/VoiceSessionView';
import {
  codebaseApi,
  type CodebaseRepo,
  type RepoFileFull,
  type RepoFileMeta,
} from '@/lib/codebaseApi';

type ActiveTab = 'voice' | 'chat' | 'graph' | 'overview';

export default function CodebaseIntelligencePage() {
  const [repos, setRepos] = useState<CodebaseRepo[]>([]);
  const [selectedRepoId, setSelectedRepoId] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<ActiveTab>('voice');
  const [addModalOpen, setAddModalOpen] = useState(false);
  const [loadingRepos, setLoadingRepos] = useState(true);
  const [busyAction, setBusyAction] = useState(false);

  // Overview & file viewer state
  const [files, setFiles] = useState<RepoFileMeta[]>([]);
  const [inspectedFile, setInspectedFile] = useState<RepoFileFull | null>(null);
  const [highlightLine, setHighlightLine] = useState<number | null>(null);

  const selectedRepo = repos.find((r) => r.repository_id === selectedRepoId) ?? repos[0] ?? null;

  const fetchRepos = useCallback(async () => {
    try {
      const res = await codebaseApi.listRepositories();
      const list = res.data.repositories || [];
      setRepos(list);
      setSelectedRepoId((prev) => {
        if (prev && list.some((r) => r.repository_id === prev)) return prev;
        return list[0]?.repository_id ?? null;
      });
    } catch {
      // handled gracefully
    } finally {
      setLoadingRepos(false);
    }
  }, []);

  useEffect(() => {
    fetchRepos();
  }, [fetchRepos]);

  // Poll indexing progress while any repository is queued/indexing
  useEffect(() => {
    const hasIndexing = repos.some((r) => r.status === 'indexing' || r.status === 'queued');
    if (!hasIndexing) return;
    const timer = setInterval(() => {
      fetchRepos();
    }, 3000);
    return () => clearInterval(timer);
  }, [repos, fetchRepos]);

  // Load files when overview tab is active
  useEffect(() => {
    if (!selectedRepo || selectedRepo.status !== 'ready' || activeTab !== 'overview') return;
    codebaseApi
      .listFiles(selectedRepo.repository_id)
      .then((res) => setFiles(res.data.files || []))
      .catch(() => setFiles([]));
  }, [selectedRepo, activeTab]);

  const handleInspectFile = async (filePath: string, line?: number) => {
    if (!selectedRepo) return;
    try {
      const res = await codebaseApi.getFileContent(selectedRepo.repository_id, filePath);
      setInspectedFile(res.data.file);
      setHighlightLine(line ?? null);
    } catch {
      // ignore
    }
  };

  const handleReindex = async (repoId: string) => {
    setBusyAction(true);
    try {
      await codebaseApi.triggerReindex(repoId);
      await fetchRepos();
    } finally {
      setBusyAction(false);
    }
  };

  const handleDelete = async (repoId: string) => {
    if (!window.confirm('Delete this repository and all its Pinecone vectors and graph data?')) return;
    setBusyAction(true);
    try {
      await codebaseApi.deleteRepository(repoId);
      setInspectedFile(null);
      await fetchRepos();
    } finally {
      setBusyAction(false);
    }
  };

  return (
    <ProtectedShell>
      <div className="flex flex-col gap-5 py-2">
        {/* Header */}
        <header className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <p className="font-label text-label-sm uppercase text-soft-accent">
              CODEBASE INTELLIGENCE
            </p>
            <h1 className="font-headline text-headline-lg-mobile text-on-surface">
              Repository Knowledge Graph &amp; Voice Assistant
            </h1>
          </div>

          {/* Mode Tabs */}
          <nav
            aria-label="Codebase intelligence views"
            className="inline-flex items-center gap-1 p-1 rounded-DEFAULT bg-surface-container border border-outline self-start"
          >
            {(
              [
                { id: 'voice', label: 'Voice', icon: 'mic' },
                { id: 'chat', label: 'Chat', icon: 'forum' },
                { id: 'graph', label: 'Graph', icon: 'hub' },
                { id: 'overview', label: 'Overview & Files', icon: 'folder_open' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`h-9 px-3 rounded-sm inline-flex items-center gap-1.5 font-label text-[12px] ${
                  activeTab === tab.id
                    ? 'bg-surface-container-high border border-primary text-on-surface'
                    : 'text-on-surface-variant hover:text-on-surface border border-transparent'
                }`}
              >
                <span className="material-symbols-outlined text-[16px]">{tab.icon}</span>
                <span>{tab.label}</span>
              </button>
            ))}
          </nav>
        </header>

        {/* Workspace Layout */}
        <div className="flex flex-col lg:flex-row gap-5 items-stretch">
          <RepoSidebarPanel
            repos={repos}
            selectedRepo={selectedRepo}
            onSelectRepo={(id) => {
              setSelectedRepoId(id);
              setInspectedFile(null);
            }}
            onOpenAddModal={() => setAddModalOpen(true)}
            onReindex={handleReindex}
            onDelete={handleDelete}
            busyAction={busyAction}
          />

          <main className="flex-1 min-w-0">
            {loadingRepos ? (
              <div className="rounded-lg bg-surface-container border border-outline p-10 text-center font-label text-[13px] text-on-surface-variant">
                Loading repositories…
              </div>
            ) : !selectedRepo ? (
              <div className="rounded-lg bg-surface-container border border-outline p-10 text-center flex flex-col items-center gap-3">
                <span className="w-12 h-12 rounded-full bg-surface-container-high border border-outline flex items-center justify-center text-accent">
                  <span className="material-symbols-outlined text-[24px]">fork_right</span>
                </span>
                <h2 className="font-headline text-title-md text-on-surface">
                  Connect your first repository
                </h2>
                <p className="font-body text-body-md text-on-surface-variant max-w-md">
                  Connect a GitHub repository or upload a ZIP archive to build an isolated Pinecone
                  namespace, Neo4j knowledge graph, and live voice assistant.
                </p>
                <button
                  type="button"
                  onClick={() => setAddModalOpen(true)}
                  className="dash-btn-primary h-10 px-5 rounded-DEFAULT font-body text-label-lg"
                >
                  Add repository
                </button>
              </div>
            ) : (
              <>
                {activeTab === 'voice' && (
                  <VoiceSessionView repo={selectedRepo} onInspectFile={handleInspectFile} />
                )}

                {activeTab === 'chat' && (
                  <ChatScreen
                    repo={selectedRepo}
                    onInspectFile={handleInspectFile}
                    onSwitchToVoice={() => setActiveTab('voice')}
                  />
                )}

                {activeTab === 'graph' && (
                  <GraphView
                    repositoryId={selectedRepo.repository_id}
                    repoName={selectedRepo.name}
                    onInspectFile={handleInspectFile}
                  />
                )}

                {activeTab === 'overview' && (
                  <div className="flex flex-col gap-4">
                    <section className="rounded-lg bg-surface-container border border-outline p-5 flex flex-col gap-3">
                      <div className="flex items-center justify-between gap-2">
                        <h2 className="font-headline text-title-md text-on-surface">
                          Architecture Summary
                        </h2>
                        <span className="font-code text-[11px] text-soft-accent">
                          {selectedRepo.pinecone_namespace}
                        </span>
                      </div>
                      <p className="font-body text-body-md text-on-surface-variant leading-relaxed">
                        {selectedRepo.architecture_summary ||
                          'Repository summary will appear once indexing completes.'}
                      </p>
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2">
                        {[
                          { label: 'Files', value: selectedRepo.file_count },
                          { label: 'Vector Chunks', value: selectedRepo.chunk_count },
                          { label: 'Graph Nodes', value: selectedRepo.symbol_count },
                          { label: 'Relationships', value: selectedRepo.edge_count },
                        ].map((stat) => (
                          <div
                            key={stat.label}
                            className="rounded-DEFAULT bg-surface border border-outline-variant p-3"
                          >
                            <p className="font-label text-[11px] uppercase text-on-surface-variant">
                              {stat.label}
                            </p>
                            <p className="font-headline text-title-md text-on-surface tabular-nums">
                              {stat.value}
                            </p>
                          </div>
                        ))}
                      </div>
                    </section>

                    <section className="rounded-lg bg-surface-container border border-outline p-5 flex flex-col gap-3">
                      <h3 className="font-label text-label-sm uppercase text-soft-accent">
                        Indexed Files ({files.length})
                      </h3>
                      <div className="max-h-[360px] overflow-y-auto divide-y divide-outline-variant">
                        {files.map((f) => (
                          <button
                            key={f.file_path}
                            type="button"
                            onClick={() => handleInspectFile(f.file_path)}
                            className="w-full py-2 px-2 text-left hover:bg-surface-container-high flex items-center justify-between gap-3 rounded-sm"
                          >
                            <span className="font-code text-[12px] text-on-surface truncate">
                              {f.file_path}
                            </span>
                            <span className="font-label text-[11px] text-on-surface-variant shrink-0">
                              {f.language} · {f.line_count} lines
                            </span>
                          </button>
                        ))}
                      </div>
                    </section>
                  </div>
                )}
              </>
            )}
          </main>
        </div>
      </div>

      {/* Source File Inspector Drawer */}
      {inspectedFile && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Source viewer: ${inspectedFile.file_path}`}
          className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <div className="w-full max-w-4xl max-h-[85vh] rounded-lg bg-surface-container border border-outline flex flex-col overflow-hidden">
            <div className="px-4 py-3 border-b border-outline flex items-center justify-between gap-2">
              <div className="min-w-0">
                <p className="font-code text-[13px] text-on-surface truncate">
                  {inspectedFile.file_path}
                </p>
                <p className="font-label text-[11px] text-on-surface-variant">
                  {inspectedFile.language} · {inspectedFile.line_count} lines
                  {highlightLine ? ` · Highlighted line ${highlightLine}` : ''}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setInspectedFile(null)}
                className="w-8 h-8 rounded-DEFAULT bg-surface-container-high border border-outline text-on-surface flex items-center justify-center"
              >
                <span className="material-symbols-outlined text-[18px]">close</span>
              </button>
            </div>
            <pre className="flex-1 overflow-auto p-4 font-code text-[12px] leading-5 text-on-surface bg-surface">
              {inspectedFile.content.split('\n').map((lineText, idx) => {
                const ln = idx + 1;
                const isHl = highlightLine === ln;
                return (
                  <div
                    key={ln}
                    className={`flex gap-3 px-2 ${isHl ? 'bg-primary/20 border-l-2 border-primary' : ''}`}
                  >
                    <span className="w-10 text-right text-on-surface-variant select-none shrink-0">
                      {ln}
                    </span>
                    <span className="whitespace-pre">{lineText}</span>
                  </div>
                );
              })}
            </pre>
          </div>
        </div>
      )}

      <AddRepoModal
        open={addModalOpen}
        onClose={() => setAddModalOpen(false)}
        onCreated={(repo) => {
          setRepos((prev) => [repo, ...prev]);
          setSelectedRepoId(repo.repository_id);
        }}
      />
    </ProtectedShell>
  );
}
