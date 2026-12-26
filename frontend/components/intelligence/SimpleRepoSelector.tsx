'use client';

import React, { useEffect, useRef, useState } from 'react';

export interface SimpleRepoOption {
  id: string;
  name: string;
  status: 'ready' | 'indexing';
}

export const VOICE_REPOS: SimpleRepoOption[] = [
  { id: 'payments-api', name: 'acme/payments-api', status: 'ready' },
  { id: 'identity-service', name: 'acme/identity-service', status: 'ready' },
  { id: 'webhook-worker', name: 'acme/webhook-worker', status: 'indexing' },
  { id: 'auth-gateway', name: 'acme/auth-gateway', status: 'ready' },
];

interface SimpleRepoSelectorProps {
  selectedId: string | null;
  onSelect: (id: string | null) => void;
  locked?: boolean;
}

export default function SimpleRepoSelector({
  selectedId,
  onSelect,
  locked = false,
}: SimpleRepoSelectorProps) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);

  const selectedRepo = VOICE_REPOS.find((r) => r.id === selectedId) ?? null;

  useEffect(() => {
    if (!open) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [open]);

  if (locked) {
    return (
      <div data-slot="repo-selector" className="w-full max-w-[380px] flex flex-col gap-1.5">
        <span className="font-label text-[11px] uppercase text-on-surface-variant">
          Repository
        </span>
        <div
          aria-readonly="true"
          className="h-11 px-3.5 rounded-DEFAULT bg-surface-container border border-outline flex items-center justify-between gap-3"
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="w-2 h-2 rounded-full bg-success shrink-0" aria-hidden="true" />
            <span className="font-code text-[13px] text-on-surface truncate">
              {selectedRepo?.name ?? 'acme/payments-api'}
            </span>
          </div>
          <span
            className="material-symbols-outlined text-[16px] text-on-surface-variant shrink-0"
            title="Repository locked during active session"
            aria-label="Locked"
          >
            lock
          </span>
        </div>
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      data-slot="repo-selector"
      className="relative w-full max-w-[380px] flex flex-col gap-1.5 text-left"
    >
      <label
        htmlFor="voice-repo-select-btn"
        className="font-label text-[11px] uppercase text-on-surface-variant"
      >
        Repository
      </label>

      <button
        id="voice-repo-select-btn"
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-haspopup="listbox"
        aria-expanded={open}
        className="h-11 px-3.5 rounded-DEFAULT bg-surface-container border border-outline hover:border-primary/50 flex items-center justify-between gap-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
      >
        {selectedRepo ? (
          <span className="flex items-center gap-2.5 min-w-0">
            <span
              className="w-2 h-2 rounded-full bg-success shrink-0"
              aria-hidden="true"
            />
            <span className="font-code text-[13px] text-on-surface truncate">
              {selectedRepo.name}
            </span>
            <span className="sr-only">Ready</span>
          </span>
        ) : (
          <span className="font-body text-body-md text-on-surface-variant truncate">
            Select a repository
          </span>
        )}

        <span
          className="material-symbols-outlined text-[18px] text-on-surface-variant shrink-0"
          aria-hidden="true"
        >
          {open ? 'expand_less' : 'expand_more'}
        </span>
      </button>

      {open && (
        <ul
          role="listbox"
          aria-label="Available repositories"
          className="absolute top-full left-0 right-0 mt-1.5 z-30 rounded-lg bg-surface-container border border-outline p-1.5 flex flex-col gap-0.5"
        >
          {VOICE_REPOS.map((repo) => {
            const isDisabled = repo.status !== 'ready';
            const isSelected = repo.id === selectedId;
            return (
              <li key={repo.id} role="option" aria-selected={isSelected} aria-disabled={isDisabled}>
                <button
                  type="button"
                  disabled={isDisabled}
                  onClick={() => {
                    if (isDisabled) return;
                    onSelect(repo.id);
                    setOpen(false);
                  }}
                  className={`w-full px-3 py-2 rounded-DEFAULT flex items-center justify-between gap-2 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ${
                    isDisabled
                      ? 'text-muted-disabled cursor-not-allowed opacity-70'
                      : isSelected
                        ? 'bg-surface-container-high border border-primary text-on-surface'
                        : 'text-on-surface hover:bg-surface-container-high border border-transparent'
                  }`}
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    <span
                      className={`w-2 h-2 rounded-full shrink-0 ${
                        repo.status === 'ready' ? 'bg-success' : 'bg-outline'
                      }`}
                      aria-hidden="true"
                    />
                    <span className="font-code text-[13px] truncate">{repo.name}</span>
                  </span>
                  <span
                    className={`font-label text-[11px] shrink-0 ${
                      repo.status === 'ready' ? 'text-success' : 'text-muted-disabled'
                    }`}
                  >
                    {repo.status === 'ready' ? 'Ready' : 'Indexing'}
                  </span>
                </button>
              </li>
            );
          })}

          {selectedId && (
            <li className="pt-1 mt-1 border-t border-outline-variant">
              <button
                type="button"
                onClick={() => {
                  onSelect(null);
                  setOpen(false);
                }}
                className="w-full px-3 py-1.5 rounded-DEFAULT text-left font-label text-[11px] text-on-surface-variant hover:bg-surface-container-high hover:text-on-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              >
                Clear selection
              </button>
            </li>
          )}
        </ul>
      )}
    </div>
  );
}
