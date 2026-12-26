'use client';

import { Suspense, useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import ProtectedShell from '@/components/ProtectedShell';
import { jiraApi } from '@/lib/api';

interface JiraStatus {
  connected: boolean;
  siteName?: string;
  siteUrl?: string;
}

function JiraMark({ className = 'w-4 h-4 shrink-0' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" className={className}>
      <path d="M11.53 2c0 2.4 1.97 4.35 4.35 4.35h1.78v1.7c0 2.4 1.94 4.34 4.34 4.35V2.84a.84.84 0 0 0-.84-.84h-9.63ZM6.77 6.8a4.362 4.362 0 0 0 4.34 4.34h1.8v1.72a4.362 4.362 0 0 0 4.34 4.34V7.63a.84.84 0 0 0-.83-.83H6.77ZM2 11.6c0 2.4 1.95 4.34 4.35 4.35h1.78v1.71c.01 2.39 1.95 4.34 4.34 4.34v-9.57a.84.84 0 0 0-.84-.83H2Z" />
    </svg>
  );
}

function JiraPageInner() {
  const params = useSearchParams();
  const [status, setStatus] = useState<JiraStatus | null>(null);
  const [loading, setLoading] = useState(true);
  const [connecting, setConnecting] = useState(false);
  const [disconnecting, setDisconnecting] = useState(false);
  const [summary, setSummary] = useState('');
  const [description, setDescription] = useState('');
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);
  const [lastIssue, setLastIssue] = useState<{ key: string; url: string } | null>(null);

  const callbackError = params.get('error');

  const load = async () => {
    setLoading(true);
    try {
      const { data } = await jiraApi.status();
      setStatus(data);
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
    window.location.assign(jiraApi.connectUrl());
  };

  const onDisconnect = async () => {
    setDisconnecting(true);
    try {
      await jiraApi.disconnect();
      await load();
    } finally {
      setDisconnecting(false);
    }
  };

  const onCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!summary.trim() || !description.trim()) return;
    setCreating(true);
    setCreateError(null);
    setLastIssue(null);
    try {
      const { data } = await jiraApi.createIssue({ summary, description });
      setLastIssue(data.issue);
      setSummary('');
      setDescription('');
    } catch (err: any) {
      setCreateError(err?.response?.data?.error?.message || 'Could not create Jira issue');
    } finally {
      setCreating(false);
    }
  };

  return (
    <ProtectedShell>
      <div className="w-full max-w-[860px] mx-auto pt-gutter-sm flex flex-col gap-gutter-md">
        {/* 1) HEADER */}
        <header className="flex flex-col gap-gutter-sm pb-gutter-lg border-b border-outline">
          <span className="font-label text-label-sm uppercase tracking-wider text-soft-accent">
            MAIN-SERVICE · JIRA OAUTH 2.0
          </span>
          <h1 className="font-headline text-headline-lg-mobile sm:text-headline-lg text-on-surface">
            Jira
          </h1>
          <p className="font-body text-body-md text-on-surface-variant max-w-lg text-pretty">
            Connect your own Jira account. Every teammate authorizes individually — there&apos;s no shared admin token.
          </p>
        </header>

        {/* OAuth callback error banner */}
        {callbackError && (
          <div
            role="alert"
            className="flex flex-wrap items-center justify-between gap-gutter-sm px-gutter-md py-3 rounded-DEFAULT bg-error-container border border-error/30 text-on-error-container"
          >
            <div className="flex items-start gap-gutter-sm min-w-0 flex-1">
              <span className="material-symbols-outlined text-title-md text-error shrink-0 mt-0.5" aria-hidden="true">
                error
              </span>
              <p className="font-body text-body-md break-words">Connection failed: {callbackError}</p>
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
            className="bg-surface-container border border-outline rounded-md px-5 py-gutter-md flex flex-wrap items-center justify-between gap-gutter-md"
          >
            <div className="flex flex-col gap-1.5 min-w-0">
              <div>
                <span className="inline-flex items-center gap-1.5 font-label text-label-sm px-gutter-sm py-0.5 rounded-sm bg-success-container border border-success/30 text-on-success-container">
                  <span className="w-1.5 h-1.5 rounded-full bg-success shrink-0" aria-hidden="true" />
                  Connected
                </span>
              </div>
              <div className="font-body text-body-md text-on-surface-variant break-words">
                <span className="text-on-surface font-medium">{status.siteName}</span>
                {status.siteUrl && (
                  <>
                    {' — '}
                    <span className="font-code text-code-sm break-all">{status.siteUrl}</span>
                  </>
                )}
              </div>
            </div>

            <button
              type="button"
              onClick={onDisconnect}
              disabled={disconnecting}
              className="inline-flex items-center justify-center h-9 px-gutter-md rounded-DEFAULT bg-surface-container-high border border-outline font-body text-label-lg text-on-surface-variant hover:text-on-surface hover:border-accent transition-colors duration-state-change ease-state-change disabled:opacity-60 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary shrink-0"
            >
              {disconnecting ? 'Disconnecting…' : 'Disconnect'}
            </button>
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
                <JiraMark className="w-4 h-4 shrink-0" />
              )}
              <span>{connecting ? 'Redirecting to Jira…' : 'Connect Jira account'}</span>
            </button>
          </div>
        )}

        {/* 3) CONNECTED CONTENT: CREATE AN ISSUE */}
        {!loading && status?.connected && (
          <section
            aria-labelledby="create-issue-title"
            className="bg-surface-container border border-outline hover:border-primary/50 rounded-md p-gutter-lg transition-colors duration-150 flex flex-col gap-gutter-md"
          >
            <h2
              id="create-issue-title"
              className="font-label text-label-sm uppercase tracking-wider text-on-surface-variant"
            >
              CREATE AN ISSUE
            </h2>

            <form onSubmit={onCreate} className="flex flex-col gap-3">
              <div>
                <label htmlFor="jira-summary" className="sr-only">
                  Summary
                </label>
                <input
                  id="jira-summary"
                  value={summary}
                  onChange={(e) => setSummary(e.target.value)}
                  placeholder="Summary"
                  disabled={creating}
                  className="w-full h-10 bg-surface-container-high border border-outline focus:border-primary rounded-DEFAULT px-3.5 font-body text-body-md text-on-surface placeholder:text-on-surface-variant outline-none transition-colors duration-150 disabled:opacity-60 focus-visible:ring-2 focus-visible:ring-primary"
                />
              </div>

              <div>
                <label htmlFor="jira-description" className="sr-only">
                  Description
                </label>
                <textarea
                  id="jira-description"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  rows={4}
                  placeholder="Description"
                  disabled={creating}
                  className="w-full min-h-[110px] bg-surface-container-high border border-outline focus:border-primary rounded-DEFAULT px-3.5 py-2.5 font-body text-body-md text-on-surface placeholder:text-on-surface-variant outline-none resize-none transition-colors duration-150 disabled:opacity-60 focus-visible:ring-2 focus-visible:ring-primary"
                />
              </div>

              <div className="pt-gutter-xs">
                <button
                  type="submit"
                  disabled={creating || !summary.trim() || !description.trim()}
                  className="dash-btn-primary h-10 px-gutter-md rounded-DEFAULT inline-flex items-center justify-center gap-gutter-xs font-body text-label-lg disabled:opacity-60 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-surface-container"
                >
                  {creating ? (
                    <>
                      <span
                        className="material-symbols-outlined text-body-md motion-safe:animate-spin"
                        aria-hidden="true"
                      >
                        progress_activity
                      </span>
                      <span>Creating…</span>
                    </>
                  ) : (
                    <span>Create issue</span>
                  )}
                </button>
              </div>
            </form>

            {createError && (
              <div
                role="alert"
                className="flex items-start gap-gutter-sm px-gutter-md py-3 rounded-DEFAULT bg-error-container border border-error/30 text-on-error-container"
              >
                <span className="material-symbols-outlined text-body-md text-error shrink-0 mt-0.5" aria-hidden="true">
                  error
                </span>
                <p className="font-body text-body-md break-words">{createError}</p>
              </div>
            )}

            {lastIssue && (
              <div
                role="status"
                className="flex items-center gap-gutter-sm px-gutter-md py-3 rounded-DEFAULT bg-success-container border border-success/30 text-on-success-container font-body text-body-md animate-fade-rise-in"
              >
                <span className="material-symbols-outlined text-body-md text-success shrink-0" aria-hidden="true">
                  check_circle
                </span>
                <span>
                  Created{' '}
                  <a
                    href={lastIssue.url}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 font-code text-code-sm underline underline-offset-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary rounded-sm"
                  >
                    {lastIssue.key}
                    <span className="material-symbols-outlined text-body-md" aria-hidden="true">
                      open_in_new
                    </span>
                  </a>
                </span>
              </div>
            )}
          </section>
        )}
      </div>
    </ProtectedShell>
  );
}

export default function JiraPage() {
  return (
    <Suspense fallback={null}>
      <JiraPageInner />
    </Suspense>
  );
}
