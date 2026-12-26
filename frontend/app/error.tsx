'use client';

import Link from 'next/link';

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="dashboard-theme min-h-screen bg-surface text-on-surface font-body antialiased flex items-center justify-center px-gutter-md py-gutter-xl">
      <main
        role="alert"
        className="w-full max-w-md bg-surface-container border border-error/30 rounded-lg p-gutter-xl flex flex-col items-center text-center gap-gutter-md"
      >
        <div className="w-12 h-12 rounded-DEFAULT bg-error-container border border-error/30 text-error flex items-center justify-center">
          <span className="material-symbols-outlined text-title-md" aria-hidden="true">
            error
          </span>
        </div>

        <div className="flex flex-col gap-gutter-xs">
          <span className="font-label text-label-sm uppercase tracking-wider text-error">
            RUNTIME EXCEPTION
          </span>
          <h1 className="font-headline text-headline-lg-mobile text-on-surface">
            Something went wrong
          </h1>
          <p className="font-body text-body-md text-on-surface-variant break-words">
            {error?.message || 'An unexpected error occurred while rendering this view.'}
          </p>
          {error?.digest && (
            <p className="font-code text-code-sm text-muted-disabled pt-1">
              Digest: {error.digest}
            </p>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-center gap-gutter-sm pt-gutter-xs">
          <button
            type="button"
            onClick={reset}
            className="dash-btn-primary h-10 px-gutter-md rounded-DEFAULT inline-flex items-center justify-center gap-gutter-xs font-body text-label-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-surface-container"
          >
            <span className="material-symbols-outlined text-body-md" aria-hidden="true">
              refresh
            </span>
            <span>Try again</span>
          </button>
          <Link
            href="/dashboard"
            className="h-10 px-gutter-md rounded-DEFAULT bg-surface-container-high border border-outline hover:border-accent text-on-surface-variant hover:text-on-surface inline-flex items-center justify-center font-body text-label-lg transition-colors duration-state-change ease-state-change focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          >
            Dashboard
          </Link>
        </div>
      </main>
    </div>
  );
}
