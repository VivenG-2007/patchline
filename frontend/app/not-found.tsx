import Link from 'next/link';

export default function NotFound() {
  return (
    <div className="dashboard-theme min-h-screen bg-surface text-on-surface font-body antialiased flex items-center justify-center px-gutter-md py-gutter-xl">
      <main className="w-full max-w-md bg-surface-container border border-outline rounded-lg p-gutter-xl flex flex-col items-center text-center gap-gutter-md">
        <div className="w-12 h-12 rounded-DEFAULT bg-surface-container-high border border-outline text-accent flex items-center justify-center">
          <span className="material-symbols-outlined text-title-md" aria-hidden="true">
            search_off
          </span>
        </div>

        <div className="flex flex-col gap-gutter-xs">
          <span className="font-label text-label-sm uppercase tracking-wider text-soft-accent">
            HTTP 404 · NOT FOUND
          </span>
          <h1 className="font-headline text-headline-lg-mobile text-on-surface">
            Page not found
          </h1>
          <p className="font-body text-body-md text-on-surface-variant">
            The route you requested does not exist or has been moved.
          </p>
        </div>

        <div className="flex flex-wrap items-center justify-center gap-gutter-sm pt-gutter-xs">
          <Link
            href="/dashboard"
            className="dash-btn-primary h-10 px-gutter-md rounded-DEFAULT inline-flex items-center justify-center gap-gutter-xs font-body text-label-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-surface-container"
          >
            <span className="material-symbols-outlined text-body-md" aria-hidden="true">
              grid_view
            </span>
            <span>Go to Dashboard</span>
          </Link>
          <Link
            href="/"
            className="h-10 px-gutter-md rounded-DEFAULT bg-surface-container-high border border-outline hover:border-accent text-on-surface-variant hover:text-on-surface inline-flex items-center justify-center font-body text-label-lg transition-colors duration-state-change ease-state-change focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          >
            Home
          </Link>
        </div>
      </main>
    </div>
  );
}
