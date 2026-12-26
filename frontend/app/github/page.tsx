'use client';

import { Suspense, useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import ProtectedShell from '@/components/ProtectedShell';
import { githubApi } from '@/lib/api';

interface GithubStatus {
  connected: boolean;
  username?: string;
  avatarUrl?: string;
}

interface Repo {
  id: number;
  fullName: string;
  private: boolean;
  url: string;
  description: string | null;
}

interface WatchedRepo {
  repositoryId: string;
  githubRepo: string;
}

function GithubMark({ className = 'w-4 h-4 shrink-0' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
      className={className}
    >
      <path d="M12 .297c-6.63 0-12 5.373-12 12 0 5.303 3.438 9.8 8.205 11.385.6.113.82-.258.82-.577 0-.285-.01-1.04-.015-2.04-3.338.724-4.042-1.61-4.042-1.61C4.422 18.07 3.633 17.7 3.633 17.7c-1.087-.744.084-.729.084-.729 1.205.084 1.838 1.236 1.838 1.236 1.07 1.835 2.809 1.305 3.495.998.108-.776.417-1.305.76-1.605-2.665-.3-5.466-1.332-5.466-5.93 0-1.31.465-2.38 1.235-3.22-.135-.303-.54-1.523.105-3.176 0 0 1.005-.322 3.3 1.23.96-.267 1.98-.399 3-.405 1.02.006 2.04.138 3 .405 2.28-1.552 3.285-1.23 3.285-1.23.645 1.653.24 2.873.12 3.176.765.84 1.23 1.91 1.23 3.22 0 4.61-2.805 5.625-5.475 5.92.42.36.81 1.096.81 2.22 0 1.606-.015 2.896-.015 3.286 0 .315.21.69.825.57C20.565 22.092 24 17.592 24 12.297c0-6.627-5.373-12-12-12" />
    </svg>
  );
}

function GithubPageInner() {
  const params = useSearchParams();
  const callbackError = params.get('error');

  const [status, setStatus] = useState<GithubStatus | null>(null);
  const [loading, setLoading] = useState(true);
  const [connecting, setConnecting] = useState(false);
  const [repos, setRepos] = useState<Repo[]>([]);
  const [reposError, setReposError] = useState<string | null>(null);
  const [watchedCount, setWatchedCount] = useState<number | null>(null);

  const [confirmingDisconnect, setConfirmingDisconnect] = useState(false);
  const [disconnecting, setDisconnecting] = useState(false);
  const [disconnectError, setDisconnectError] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    setReposError(null);
    try {
      const { data } = await githubApi.status();
      setStatus(data);
      if (data.connected) {
        try {
          const reposRes = await githubApi.listRepos();
          setRepos(reposRes.data.repos);
        } catch (err: any) {
          setReposError(err?.response?.data?.error?.message || 'Could not load repositories');
        }
        try {
          const watchedRes = await githubApi.listWatched();
          setWatchedCount((watchedRes.data.repositories as WatchedRepo[]).length);
        } catch {
          // Non-critical to the page's main purpose — the disconnect
          // confirmation just won't show a repo count if this fails.
          setWatchedCount(null);
        }
      }
    } catch {
      setStatus({ connected: false });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const onConnect = () => {
    setConnecting(true);
    window.location.assign(githubApi.connectUrl());
  };

  const onConfirmDisconnect = async () => {
    setDisconnecting(true);
    setDisconnectError(null);
    try {
      await githubApi.disconnect();
      setRepos([]);
      setWatchedCount(null);
      setConfirmingDisconnect(false);
      await load();
    } catch (err: any) {
      setDisconnectError(err?.response?.data?.error?.message || 'Could not disconnect GitHub — please try again.');
    } finally {
      setDisconnecting(false);
    }
  };

  return (
    <ProtectedShell>
      <div className="w-full max-w-[860px] mx-auto pt-gutter-sm flex flex-col gap-gutter-md">
        {/* 1) HEADER */}
        <header className="flex flex-col gap-gutter-sm pb-gutter-lg border-b border-outline">
          <span className="font-label text-label-sm uppercase tracking-wider text-soft-accent">
            MAIN-SERVICE · GITHUB OAUTH
          </span>
          <h1 className="font-headline text-headline-lg-mobile sm:text-headline-lg text-on-surface">
            GitHub
          </h1>
          <p className="font-body text-body-md text-on-surface-variant max-w-lg text-pretty">
            Connect your own GitHub account. Patchline never sees your password, and the token is encrypted at rest.
          </p>
        </header>

        {/* OAuth callback error banner */}
        {callbackError && (
          <div
            role="alert"
            className="flex items-start gap-gutter-sm px-gutter-md py-3 rounded-DEFAULT bg-error-container border border-error/30 text-on-error-container"
          >
            <span className="material-symbols-outlined text-title-md text-error shrink-0 mt-0.5" aria-hidden="true">
              error
            </span>
            <p className="font-body text-body-md">Connection failed: {callbackError}</p>
          </div>
        )}

        {/* 2) CONNECTION STATUS / ACTION */}
        {loading ? (
          <div role="status" className="flex items-center gap-gutter-sm pt-gutter-xs">
            <span
              className="material-symbols-outlined text-body-md text-accent shrink-0 motion-safe:animate-spin"
              aria-hidden="true"
            >
              progress_activity
            </span>
            <span className="font-body text-body-md text-on-surface-variant">
              Checking connection...
            </span>
          </div>
        ) : status?.connected ? (
          <div
            role="status"
            className="bg-surface-container border border-outline rounded-md px-5 py-gutter-md flex flex-col gap-gutter-md"
          >
            <div className="flex flex-wrap items-center justify-between gap-gutter-md">
              <div className="flex items-center gap-3 min-w-0">
                {status.avatarUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={status.avatarUrl}
                    alt={status.username || 'GitHub avatar'}
                    className="w-8 h-8 rounded-full border border-outline shrink-0"
                  />
                ) : (
                  <div className="w-8 h-8 rounded-full bg-surface-container-high border border-outline flex items-center justify-center text-on-surface-variant shrink-0">
                    <GithubMark className="w-4 h-4" />
                  </div>
                )}
                <div className="flex flex-wrap items-center gap-x-gutter-sm gap-y-1 min-w-0">
                  <span className="inline-flex items-center gap-1.5 font-label text-label-sm px-gutter-sm py-0.5 rounded-sm bg-success-container border border-success/30 text-on-success-container">
                    <span className="w-1.5 h-1.5 rounded-full bg-success shrink-0" aria-hidden="true" />
                    Connected
                  </span>
                  {status.username && (
                    <span className="font-body text-body-md text-on-surface-variant truncate">
                      @{status.username}
                    </span>
                  )}
                </div>
              </div>

              {!confirmingDisconnect && (
                <button
                  type="button"
                  onClick={() => setConfirmingDisconnect(true)}
                  className="inline-flex items-center justify-center h-9 px-gutter-md rounded-DEFAULT bg-surface-container-high border border-outline font-body text-label-lg text-on-surface-variant hover:text-on-surface hover:border-accent transition-colors duration-state-change ease-state-change focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                >
                  Disconnect
                </button>
              )}
            </div>

            {confirmingDisconnect && (
              <div className="pt-gutter-md border-t border-outline flex flex-col gap-3">
                <div>
                  <p className="font-body text-label-lg text-on-surface">
                    Disconnect this GitHub account?
                  </p>
                  <p className="font-body text-body-md text-on-surface-variant mt-1">
                    This revokes Patchline&apos;s access token at GitHub
                    {watchedCount ? (
                      <>
                        {' '}and stops continuous scanning on{' '}
                        <strong className="text-on-surface font-semibold">{watchedCount}</strong>{' '}
                        watched {watchedCount === 1 ? 'repository' : 'repositories'} (their push webhooks are removed too)
                      </>
                    ) : null}
                    . You can reconnect at any time.
                  </p>
                </div>

                {disconnectError && (
                  <div
                    role="alert"
                    className="flex items-start gap-gutter-sm px-gutter-md py-2.5 rounded-DEFAULT bg-error-container border border-error/30 text-on-error-container"
                  >
                    <span className="material-symbols-outlined text-body-md text-error shrink-0 mt-0.5" aria-hidden="true">
                      error
                    </span>
                    <p className="font-body text-body-md">{disconnectError}</p>
                  </div>
                )}

                <div className="flex flex-wrap items-center gap-gutter-sm">
                  <button
                    type="button"
                    onClick={onConfirmDisconnect}
                    disabled={disconnecting}
                    className="inline-flex items-center justify-center h-9 px-gutter-md rounded-DEFAULT bg-error-container border border-error/30 font-body text-label-lg text-on-error-container hover:border-error transition-colors duration-state-change ease-state-change disabled:opacity-60 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                  >
                    {disconnecting ? 'Disconnecting…' : 'Yes, disconnect'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setConfirmingDisconnect(false);
                      setDisconnectError(null);
                    }}
                    disabled={disconnecting}
                    className="inline-flex items-center justify-center h-9 px-gutter-md rounded-DEFAULT bg-surface-container-high border border-outline font-body text-label-lg text-on-surface-variant hover:text-on-surface hover:border-accent transition-colors duration-state-change ease-state-change disabled:opacity-60 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            )}
          </div>
        ) : (
          <div className="pt-gutter-xs">
            <button
              type="button"
              onClick={onConnect}
              disabled={connecting}
              aria-busy={connecting}
              className="dash-btn-primary inline-flex items-center justify-center gap-gutter-sm h-10 px-gutter-md rounded-DEFAULT font-body text-label-lg disabled:opacity-60 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-surface"
            >
              {connecting ? (
                <span
                  className="material-symbols-outlined text-body-md shrink-0 motion-safe:animate-spin"
                  aria-hidden="true"
                >
                  progress_activity
                </span>
              ) : (
                <GithubMark className="w-4 h-4 shrink-0" />
              )}
              <span>{connecting ? 'Redirecting to GitHub…' : 'Connect GitHub account'}</span>
            </button>
          </div>
        )}

        {/* 3) REPOSITORIES LIST */}
        {!loading && status?.connected && (
          <section aria-labelledby="repos-section-label" className="flex flex-col gap-gutter-sm pt-gutter-xs">
            <h2
              id="repos-section-label"
              className="font-label text-label-sm uppercase tracking-wider text-on-surface-variant"
            >
              REPOSITORIES
            </h2>

            {reposError && (
              <div
                role="alert"
                className="flex flex-wrap items-center justify-between gap-gutter-sm px-gutter-md py-3 rounded-DEFAULT bg-error-container border border-error/30 text-on-error-container"
              >
                <div className="flex items-start gap-gutter-sm min-w-0">
                  <span className="material-symbols-outlined text-title-md text-error shrink-0 mt-0.5" aria-hidden="true">
                    error
                  </span>
                  <p className="font-body text-body-md">{reposError}</p>
                </div>
                <button
                  type="button"
                  onClick={load}
                  className="inline-flex items-center justify-center h-8 px-3 rounded-DEFAULT bg-surface-container-high border border-outline font-body text-label-md text-on-surface hover:border-accent transition-colors duration-state-change ease-state-change focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary shrink-0"
                >
                  Retry
                </button>
              </div>
            )}

            {repos.length === 0 && !reposError ? (
              <div className="bg-surface-container border border-outline rounded-md px-gutter-lg py-12 flex flex-col items-center text-center gap-gutter-sm">
                <div className="w-10 h-10 rounded-DEFAULT bg-surface-container-high border border-outline flex items-center justify-center text-on-surface-variant">
                  <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                    folder_off
                  </span>
                </div>
                <p className="font-body text-label-lg text-on-surface">No repositories found</p>
                <p className="font-body text-body-md text-on-surface-variant max-w-sm">
                  Grant repo access when connecting, or add repositories on GitHub.
                </p>
                <button
                  type="button"
                  onClick={load}
                  className="mt-gutter-xs inline-flex items-center gap-1.5 h-9 px-gutter-md rounded-DEFAULT bg-surface-container-high border border-outline font-body text-label-lg text-on-surface-variant hover:text-on-surface hover:border-accent transition-colors duration-state-change ease-state-change focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                >
                  <span className="material-symbols-outlined text-body-md" aria-hidden="true">
                    refresh
                  </span>
                  <span>Refresh</span>
                </button>
              </div>
            ) : !reposError ? (
              <ul className="flex flex-col gap-gutter-sm list-none p-0 m-0">
                {repos.map((r) => (
                  <li key={r.id}>
                    <a
                      href={r.url}
                      target="_blank"
                      rel="noreferrer"
                      className="repo-row w-full rounded-md px-5 py-gutter-md flex flex-col sm:flex-row sm:items-center justify-between gap-gutter-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                    >
                      <div className="flex flex-col gap-gutter-xs min-w-0">
                        <span className="font-body text-label-lg text-on-surface break-words transition-colors">
                          {r.fullName}
                        </span>
                        {r.description && (
                          <span
                            className="font-body text-body-md text-on-surface-variant break-words line-clamp-2"
                            title={r.description}
                          >
                            {r.description}
                          </span>
                        )}
                      </div>
                      {r.private && (
                        <span className="self-start sm:self-center shrink-0 font-label text-label-sm bg-surface-container-high border border-outline text-on-surface-variant rounded-sm px-gutter-sm py-0.5">
                          Private
                        </span>
                      )}
                    </a>
                  </li>
                ))}
              </ul>
            ) : null}
          </section>
        )}
      </div>
    </ProtectedShell>
  );
}

export default function GithubPage() {
  return (
    <Suspense fallback={null}>
      <GithubPageInner />
    </Suspense>
  );
}
