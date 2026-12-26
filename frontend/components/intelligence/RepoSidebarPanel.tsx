'use client';

import React, { useState } from 'react';
import type { CodebaseRepo, CodebaseRepoStatus } from '@/lib/codebaseApi';

interface RepoSidebarPanelProps {
  repos: CodebaseRepo[];
  selectedRepo: CodebaseRepo | null;
  onSelectRepo: (repoId: string) => void;
  onOpenAddModal: () => void;
  onReindex: (repoId: string) => void;
  onDelete: (repoId: string) => void;
  busyAction?: boolean;
}

export function RepoStatusPill({
  status,
  progress,
}: {
  status: CodebaseRepoStatus;
  progress?: number;
}) {
  if (status === 'ready') {
    return (
      <span className="pill-verified inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full border font-label text-[11px] leading-4 shrink-0">
        <span className="w-1.5 h-1.5 rounded-full bg-success" aria-hidden="true" />
        Ready
      </span>
    );
  }
  if (status === 'indexing' || status === 'queued') {
    return (
      <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-primary/15 border border-primary/40 text-soft-accent font-label text-[11px] leading-4 shrink-0 tabular-nums">
        <span className="w-1.5 h-1.5 rounded-full bg-primary animate-pulse" aria-hidden="true" />
        {status === 'queued' ? 'Queued' : `Indexing ${progress ?? 0}%`}
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-error-container border border-error/40 text-on-error-container font-label text-[11px] leading-4 shrink-0">
      <span className="w-1.5 h-1.5 rounded-full bg-error" aria-hidden="true" />
      Failed
    </span>
  );
}

function RepoSourceIcon({ source }: { source: CodebaseRepo['source_type'] }) {
  if (source === 'zip') {
    return (
      <span
        className="material-symbols-outlined text-[16px] text-on-surface-variant shrink-0"
        title="ZIP archive"
        aria-hidden="true"
      >
        folder_zip
      </span>
    );
  }
  return (
    <svg
      viewBox="0 0 16 16"
      fill="currentColor"
      className="w-4 h-4 text-on-surface-variant shrink-0"
      aria-hidden="true"
    >
      <path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.013 8.013 0 0016 8c0-4.42-3.58-8-8-8z" />
    </svg>
  );
}

function PanelBody({
  repos,
  selectedRepo,
  onSelectRepo,
  onOpenAddModal,
  onReindex,
  onDelete,
  busyAction,
}: RepoSidebarPanelProps) {
  return (
    <div className="flex flex-col gap-gutter-md">
      <div className="flex flex-col gap-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-headline text-title-md text-on-surface">Repositories</h2>
          <span className="font-label text-[11px] text-on-surface-variant tabular-nums">
            {repos.length} total
          </span>
        </div>

        <button
          type="button"
          onClick={onOpenAddModal}
          className="dash-btn-primary w-full h-9 px-3 rounded-DEFAULT inline-flex items-center justify-center gap-2 font-body text-label-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
        >
          <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
            add
          </span>
          <span>Add repository</span>
        </button>
      </div>

      {repos.length === 0 ? (
        <p className="font-body text-[13px] text-on-surface-variant py-2">
          No repositories yet. Connect a GitHub repo or upload a ZIP archive to begin.
        </p>
      ) : (
        <ul aria-label="Indexed repositories" className="flex flex-col gap-2 max-h-[300px] overflow-y-auto">
          {repos.map((repo) => {
            const isSelected = selectedRepo?.repository_id === repo.repository_id;
            return (
              <li key={repo.repository_id}>
                <button
                  type="button"
                  onClick={() => onSelectRepo(repo.repository_id)}
                  aria-pressed={isSelected}
                  className={`w-full text-left px-3 py-2.5 rounded-DEFAULT border flex flex-col gap-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ${
                    isSelected
                      ? 'bg-surface-container-high border-primary'
                      : 'bg-surface border-outline hover:border-primary/50'
                  }`}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <RepoSourceIcon source={repo.source_type} />
                    <span
                      title={repo.name}
                      className="font-code text-[12px] leading-4 text-on-surface truncate"
                    >
                      {repo.name}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-label text-[11px] text-on-surface-variant truncate">
                      {repo.default_branch}
                      {repo.commit_sha ? ` · ${repo.commit_sha.slice(0, 7)}` : ''}
                    </span>
                    <RepoStatusPill status={repo.status} progress={repo.progress} />
                  </div>
                  {(repo.status === 'indexing' || repo.status === 'queued') && (
                    <div className="w-full h-1.5 rounded-full bg-surface-container-high overflow-hidden">
                      <div
                        className="h-full bg-primary transition-all duration-300"
                        style={{ width: `${Math.max(5, repo.progress || 0)}%` }}
                      />
                    </div>
                  )}
                </button>
              </li>
            );
          })}
        </ul>
      )}

      {selectedRepo && (
        <div className="pt-gutter-md border-t border-outline-variant flex flex-col gap-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-label text-label-sm uppercase text-soft-accent">Repository info</h3>
            <span className="font-label text-[11px] text-on-surface-variant">
              {selectedRepo.stage}
            </span>
          </div>

          {selectedRepo.error_message && (
            <div className="rounded-DEFAULT bg-error-container border border-error/40 px-2.5 py-2 text-[11px] text-on-error-container break-words">
              {selectedRepo.error_message}
            </div>
          )}

          <dl className="grid grid-cols-2 gap-x-3 gap-y-2 text-[12px]">
            <div className="flex flex-col gap-0.5 min-w-0">
              <dt className="font-label text-[11px] text-on-surface-variant">Branch</dt>
              <dd className="font-code text-on-surface truncate">{selectedRepo.default_branch}</dd>
            </div>
            <div className="flex flex-col gap-0.5 min-w-0">
              <dt className="font-label text-[11px] text-on-surface-variant">Commit</dt>
              <dd className="font-code text-on-surface truncate">
                {selectedRepo.commit_sha ? selectedRepo.commit_sha.slice(0, 8) : '—'}
              </dd>
            </div>
            <div className="flex flex-col gap-0.5 min-w-0">
              <dt className="font-label text-[11px] text-on-surface-variant">Languages</dt>
              <dd className="font-body text-on-surface truncate">
                {selectedRepo.languages?.length ? selectedRepo.languages.join(', ') : '—'}
              </dd>
            </div>
            <div className="flex flex-col gap-0.5 min-w-0">
              <dt className="font-label text-[11px] text-on-surface-variant">Frameworks</dt>
              <dd className="font-body text-on-surface truncate">
                {selectedRepo.frameworks?.length ? selectedRepo.frameworks.join(', ') : '—'}
              </dd>
            </div>
            <div className="flex flex-col gap-0.5 min-w-0">
              <dt className="font-label text-[11px] text-on-surface-variant">Files / Chunks</dt>
              <dd className="font-code text-on-surface tabular-nums">
                {selectedRepo.file_count} / {selectedRepo.chunk_count}
              </dd>
            </div>
            <div className="flex flex-col gap-0.5 min-w-0">
              <dt className="font-label text-[11px] text-on-surface-variant">Graph</dt>
              <dd className="font-code text-on-surface tabular-nums">
                {selectedRepo.symbol_count}n · {selectedRepo.edge_count}e
              </dd>
            </div>
          </dl>

          <div className="grid grid-cols-2 gap-2 pt-1">
            <button
              type="button"
              disabled={busyAction || selectedRepo.status === 'indexing'}
              onClick={() => onReindex(selectedRepo.repository_id)}
              className="h-8 px-2.5 rounded-DEFAULT bg-surface-container-high border border-outline text-on-surface hover:border-accent disabled:opacity-50 inline-flex items-center justify-center gap-1.5 font-label text-[12px]"
            >
              <span className="material-symbols-outlined text-[15px]" aria-hidden="true">
                refresh
              </span>
              <span>Re-index</span>
            </button>
            <button
              type="button"
              disabled={busyAction}
              onClick={() => onDelete(selectedRepo.repository_id)}
              className="h-8 px-2.5 rounded-DEFAULT bg-error-container border border-error/30 text-on-error-container hover:border-error disabled:opacity-50 inline-flex items-center justify-center gap-1.5 font-label text-[12px]"
            >
              <span className="material-symbols-outlined text-[15px]" aria-hidden="true">
                delete
              </span>
              <span>Delete</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export default function RepoSidebarPanel(props: RepoSidebarPanelProps) {
  const [sheetOpen, setSheetOpen] = useState(false);

  return (
    <>
      <section
        data-slot="repo-selector"
        aria-label="Repository selector"
        className="lg:hidden bg-surface-container border border-outline rounded-lg p-3"
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            {props.selectedRepo && <RepoSourceIcon source={props.selectedRepo.source_type} />}
            <div className="min-w-0">
              <p className="font-label text-[10px] uppercase text-soft-accent">Active repository</p>
              <p className="font-code text-[12px] text-on-surface truncate">
                {props.selectedRepo?.name || 'None selected'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {props.selectedRepo && (
              <RepoStatusPill status={props.selectedRepo.status} progress={props.selectedRepo.progress} />
            )}
            <button
              type="button"
              onClick={() => setSheetOpen((v) => !v)}
              className="h-8 px-2.5 rounded-DEFAULT bg-surface-container-high border border-outline text-on-surface font-label text-[11px] inline-flex items-center gap-1"
            >
              <span>{sheetOpen ? 'Close' : 'Switch'}</span>
              <span className="material-symbols-outlined text-[16px]">
                {sheetOpen ? 'expand_less' : 'expand_more'}
              </span>
            </button>
          </div>
        </div>

        {sheetOpen && (
          <div className="mt-3 pt-3 border-t border-outline-variant">
            <PanelBody
              {...props}
              onSelectRepo={(id) => {
                props.onSelectRepo(id);
                setSheetOpen(false);
              }}
            />
          </div>
        )}
      </section>

      <aside
        data-slot="repo-selector"
        aria-label="Repositories"
        className="hidden lg:block w-[290px] shrink-0 bg-surface-container border border-outline rounded-lg p-gutter-md self-start"
      >
        <PanelBody {...props} />
      </aside>
    </>
  );
}
