'use client';

import React, { useEffect, useState } from 'react';
import { githubApi } from '@/lib/api';
import { codebaseApi, type CodebaseRepo } from '@/lib/codebaseApi';

interface AddRepoModalProps {
  open: boolean;
  onClose: () => void;
  onCreated: (repo: CodebaseRepo) => void;
}

interface GithubRepoItem {
  id: number;
  fullName?: string;
  full_name?: string;
  name?: string;
  url?: string;
  html_url?: string;
  defaultBranch?: string;
  default_branch?: string;
  private?: boolean;
}

export default function AddRepoModal({ open, onClose, onCreated }: AddRepoModalProps) {
  const [mode, setMode] = useState<'github' | 'zip'>('github');
  const [selectedGhRepo, setSelectedGhRepo] = useState('');
  const [githubUrl, setGithubUrl] = useState('');
  const [branch, setBranch] = useState('main');
  const [zipName, setZipName] = useState('');
  const [zipFile, setZipFile] = useState<File | null>(null);
  const [ghRepos, setGhRepos] = useState<GithubRepoItem[]>([]);
  const [loadingGh, setLoadingGh] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open || mode !== 'github') return;
    setLoadingGh(true);
    githubApi
      .listRepos()
      .then((res) => {
        const list = res.data?.repos || res.data || [];
        setGhRepos(Array.isArray(list) ? list : []);
      })
      .catch(() => setGhRepos([]))
      .finally(() => setLoadingGh(false));
  }, [open, mode]);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      if (mode === 'github') {
        const trimmed = githubUrl.trim();
        if (!trimmed) {
          setError('Enter a GitHub repository URL or owner/repo.');
          setSubmitting(false);
          return;
        }
        const name = trimmed.replace(/^https?:\/\/github\.com\//i, '').replace(/\.git$/i, '').replace(/\/$/, '');
        const res = await codebaseApi.createRepository({
          name,
          source_type: 'github',
          github_url: trimmed.startsWith('http') ? trimmed : `https://github.com/${name}`,
          default_branch: branch.trim() || 'main',
          auto_index: true,
        });
        onCreated(res.data.repository);
        setGithubUrl('');
        onClose();
      } else {
        if (!zipFile) {
          setError('Select a .zip archive of your repository.');
          setSubmitting(false);
          return;
        }
        const name = (zipName.trim() || zipFile.name.replace(/\.zip$/i, '')).slice(0, 120);
        const created = await codebaseApi.createRepository({
          name,
          source_type: 'zip',
          default_branch: 'archive',
          auto_index: false,
        });
        const repo = created.data.repository;
        await codebaseApi.uploadZip(repo.repository_id, zipFile);
        onCreated({ ...repo, status: 'indexing', stage: 'queued', progress: 5 });
        setZipFile(null);
        setZipName('');
        onClose();
      }
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { detail?: string; error?: { message?: string } } } })?.response?.data
          ?.detail ||
        (err as { response?: { data?: { error?: { message?: string } } } })?.response?.data?.error?.message ||
        (err instanceof Error ? err.message : 'Failed to add repository');
      setError(msg);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Add repository to Codebase Intelligence"
      className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4"
    >
      <div className="w-full max-w-lg rounded-lg bg-surface-container border border-outline p-5 flex flex-col gap-4">
        <div className="flex items-center justify-between gap-2">
          <div>
            <p className="font-label text-[11px] uppercase text-soft-accent">Codebase Intelligence</p>
            <h2 className="font-headline text-title-md text-on-surface">Add Repository</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="w-8 h-8 rounded-DEFAULT bg-surface-container-high border border-outline text-on-surface-variant hover:text-on-surface flex items-center justify-center"
          >
            <span className="material-symbols-outlined text-[18px]">close</span>
          </button>
        </div>

        {/* Mode toggle */}
        <div className="grid grid-cols-2 gap-2 p-1 rounded-DEFAULT bg-surface border border-outline">
          <button
            type="button"
            onClick={() => {
              setMode('github');
              setError(null);
            }}
            className={`h-9 rounded-sm font-label text-[12px] inline-flex items-center justify-center gap-1.5 ${
              mode === 'github'
                ? 'bg-surface-container-high border border-primary text-on-surface'
                : 'text-on-surface-variant hover:text-on-surface'
            }`}
          >
            <span className="material-symbols-outlined text-[16px]">code</span>
            <span>GitHub Repository</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('zip');
              setError(null);
            }}
            className={`h-9 rounded-sm font-label text-[12px] inline-flex items-center justify-center gap-1.5 ${
              mode === 'zip'
                ? 'bg-surface-container-high border border-primary text-on-surface'
                : 'text-on-surface-variant hover:text-on-surface'
            }`}
          >
            <span className="material-symbols-outlined text-[16px]">folder_zip</span>
            <span>Upload ZIP Archive</span>
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col gap-3.5">
          {mode === 'github' ? (
            <>
              {ghRepos.length > 0 && (
                <div className="flex flex-col gap-1">
                  <label className="font-label text-[11px] uppercase text-on-surface-variant">
                    Your Connected GitHub Repositories
                  </label>
                  <select
                    key="github-repo-select"
                    value={selectedGhRepo}
                    onChange={(e) => {
                      setSelectedGhRepo(e.target.value);
                      const picked = ghRepos.find((r) => (r.fullName || r.full_name || r.name) === e.target.value);
                      if (picked) {
                        const label = picked.fullName || picked.full_name || picked.name || '';
                        setGithubUrl(picked.url || picked.html_url || label);
                        setBranch(picked.defaultBranch || picked.default_branch || 'main');
                      }
                    }}
                    className="h-10 px-3 rounded-DEFAULT bg-surface-container-high border border-outline text-on-surface font-code text-[12px]"
                  >
                    <option value="">{loadingGh ? 'Loading repos…' : 'Pick a connected GitHub repo…'}</option>
                    {ghRepos.map((r) => {
                      const label = r.fullName || r.full_name || r.name || String(r.id);
                      const br = r.defaultBranch || r.default_branch || 'main';
                      return (
                        <option key={r.id} value={label}>
                          {label}{r.private ? ' (private)' : ''} · {br}
                        </option>
                      );
                    })}
                  </select>
                </div>
              )}

              <div className="flex flex-col gap-1">
                <label className="font-label text-[11px] uppercase text-on-surface-variant">
                  GitHub URL or owner/repo
                </label>
                <input
                  key="github-url-input"
                  type="text"
                  value={githubUrl}
                  onChange={(e) => setGithubUrl(e.target.value)}
                  placeholder="https://github.com/owner/repo"
                  className="h-10 px-3 rounded-DEFAULT bg-surface-container-high border border-outline text-on-surface font-code text-[12px]"
                  required
                />
              </div>

              <div className="flex flex-col gap-1">
                <label className="font-label text-[11px] uppercase text-on-surface-variant">
                  Branch
                </label>
                <input
                  key="github-branch-input"
                  type="text"
                  value={branch}
                  onChange={(e) => setBranch(e.target.value)}
                  placeholder="main"
                  className="h-10 px-3 rounded-DEFAULT bg-surface-container-high border border-outline text-on-surface font-code text-[12px]"
                />
              </div>
            </>
          ) : (
            <>
              <div className="flex flex-col gap-1">
                <label className="font-label text-[11px] uppercase text-on-surface-variant">
                  Repository Name (optional)
                </label>
                <input
                  key="zip-name-input"
                  type="text"
                  value={zipName}
                  onChange={(e) => setZipName(e.target.value)}
                  placeholder="e.g. billing-service"
                  className="h-10 px-3 rounded-DEFAULT bg-surface-container-high border border-outline text-on-surface font-code text-[12px]"
                />
              </div>

              <div className="flex flex-col gap-1">
                <label className="font-label text-[11px] uppercase text-on-surface-variant">
                  ZIP File (max 50 MB)
                </label>
                <input
                  key="zip-file-input"
                  type="file"
                  accept=".zip"
                  onChange={(e) => setZipFile(e.target.files?.[0] || null)}
                  className="block w-full text-[12px] text-on-surface-variant file:mr-3 file:py-2 file:px-3 file:rounded-DEFAULT file:border file:border-outline file:bg-surface-container-high file:text-on-surface"
                  required
                />
                <p className="font-body text-[11px] text-on-surface-variant">
                  Automatically ignores node_modules, .git, .env, binaries, and build artifacts.
                </p>
              </div>
            </>
          )}

          {error && (
            <div className="rounded-DEFAULT bg-error-container border border-error/40 px-3 py-2 text-[12px] text-on-error-container">
              {error}
            </div>
          )}

          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="h-9 px-4 rounded-DEFAULT bg-surface-container-high border border-outline text-on-surface font-label text-[12px]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="dash-btn-primary h-9 px-4 rounded-DEFAULT font-body text-label-lg disabled:opacity-50"
            >
              {submitting ? 'Starting ingestion…' : 'Connect & Index'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
