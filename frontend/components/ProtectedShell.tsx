'use client';

import { useEffect, useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import Link from 'next/link';
import { useAuth } from '@/context/AuthContext';
import { getConnectionStatus } from '@/lib/api';
import ThemeToggle from './ThemeToggle';
import NotificationBell from './NotificationBell';
import CommandSearch from './CommandSearch';

const NAV = [
  { href: '/dashboard', label: 'Dashboard', icon: 'grid_view' },
  { href: '/github', label: 'Repositories', icon: 'folder_open' },
  { href: '/scanner', label: 'Scans', icon: 'radar' },
  { href: '/scanner/history', label: 'Security', icon: 'verified_user' },
  { href: '/upload', label: 'AI Fixes', icon: 'auto_awesome' },
  { href: '/jira', label: 'Pipelines', icon: 'account_tree' },
];

const MOBILE_NAV = [
  { href: '/dashboard', label: 'Dashboard', icon: 'grid_view' },
  { href: '/github', label: 'Repositories', icon: 'folder_open' },
  { href: '/scanner', label: 'Scans', icon: 'radar' },
  { href: '/upload', label: 'AI Fixes', icon: 'auto_awesome' },
  { href: '/onboarding', label: 'Settings', icon: 'settings' },
];

function isRouteActive(pathname: string | null, href: string): boolean {
  if (!pathname) return false;
  if (href === '/dashboard') return pathname === '/dashboard';
  if (href === '/scanner') return pathname === '/scanner';
  return pathname.startsWith(href);
}

const SEGMENT_LABELS: Record<string, string> = {
  dashboard: 'Dashboard',
  github: 'Repositories',
  scanner: 'Scans',
  history: 'Security',
  upload: 'AI Fixes',
  jira: 'Pipelines',
  onboarding: 'Settings',
};

export default function ProtectedShell({ children }: { children: React.ReactNode }) {
  const { user, loading, logout } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const [setupIncomplete, setSetupIncomplete] = useState(false);

  useEffect(() => {
    if (!loading && !user) router.push('/login');
  }, [loading, user, router]);

  useEffect(() => {
    if (!user) return;
    getConnectionStatus().then(({ githubConnected, jiraConnected }) => {
      setSetupIncomplete(!githubConnected || !jiraConnected);
    });
  }, [user, pathname]);

  const handleLogout = async () => {
    await logout();
    router.push('/');
  };

  if (loading) {
    return (
      <div className="dashboard-theme min-h-screen bg-surface flex items-center justify-center font-label text-code-sm text-on-surface-variant">
        <div className="flex items-center gap-2">
          <div className="w-2 h-2 rounded-full bg-accent pulse-dot" />
          <span>Authenticating…</span>
        </div>
      </div>
    );
  }
  if (!user) return null;

  const pathSegments = (pathname || '/').split('/').filter(Boolean);

  return (
    <div className="dashboard-theme min-h-screen bg-surface text-on-surface font-body antialiased flex flex-col md:flex-row selection:bg-primary/25">
      {/* Skip link for Accessibility */}
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-[100] focus:px-3 focus:py-1.5 focus:bg-primary focus:text-on-primary focus:rounded-sm focus:font-label focus:text-label-sm"
      >
        Skip to main content
      </a>

      {/* Fixed Left Sidebar (Desktop & Tablet) */}
      <aside
        aria-label="Primary navigation"
        className="hidden md:flex md:fixed md:inset-y-0 md:left-0 z-30 w-14 bg-surface-container border-r border-outline flex-col items-center py-gutter-md justify-between"
      >
        <div className="flex flex-col items-center gap-gutter-lg w-full">
          {/* PatchLine Logo Mark */}
          <Link
            href="/dashboard"
            aria-label="PatchLine AI Home"
            className="w-9 h-9 rounded-full bg-surface-container-high border border-primary/50 flex items-center justify-center text-accent transition-colors duration-state-change ease-state-change hover:border-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          >
            <span className="material-symbols-outlined text-title-md" aria-hidden="true">
              shield
            </span>
          </Link>

          {/* 6 Navigation Icon Links + preserved Finish Setup link */}
          <nav className="flex flex-col items-center gap-gutter-sm w-full px-gutter-xs">
            {NAV.map(({ href, label, icon }) => {
              const active = isRouteActive(pathname, href);
              return (
                <Link
                  key={href}
                  href={href}
                  aria-label={label}
                  aria-current={active ? 'page' : undefined}
                  title={label}
                  className={`w-10 h-10 rounded-DEFAULT flex items-center justify-center transition-colors duration-state-change ease-state-change focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ${
                    active
                      ? 'bg-surface-container-high border border-primary text-accent'
                      : 'text-on-surface-variant hover:text-on-surface hover:bg-surface-container-high border border-transparent'
                  }`}
                >
                  <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                    {icon}
                  </span>
                </Link>
              );
            })}

            {setupIncomplete && (
              <Link
                href="/onboarding"
                aria-label="Finish Setup"
                title="Finish Setup"
                className="w-10 h-10 mt-1 rounded-DEFAULT border border-dashed border-medium text-medium hover:bg-surface-container-high flex items-center justify-center transition-colors duration-state-change ease-state-change focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              >
                <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                  radio_button_checked
                </span>
              </Link>
            )}
          </nav>
        </div>

        {/* Settings pinned at bottom */}
        <Link
          href="/onboarding"
          aria-label="Settings"
          title="Settings"
          aria-current={pathname === '/onboarding' ? 'page' : undefined}
          className={`w-10 h-10 rounded-DEFAULT flex items-center justify-center transition-colors duration-state-change ease-state-change focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ${
            pathname === '/onboarding'
              ? 'bg-surface-container-high border border-primary text-accent'
              : 'text-on-surface-variant hover:text-on-surface hover:bg-surface-container-high border border-transparent'
          }`}
        >
          <span className="material-symbols-outlined text-title-md" aria-hidden="true">
            settings
          </span>
        </Link>
      </aside>

      {/* Main Shell Column (offset by 56px sidebar on md+) */}
      <div className="flex-1 flex flex-col min-w-0 md:pl-14">
        {/* Sticky Top Bar (solid background, no backdrop blur) */}
        <header className="sticky top-0 z-20 h-16 bg-surface-container border-b border-outline px-gutter-md md:px-gutter-lg flex items-center justify-between gap-gutter-md">
          {/* Left: Breadcrumb + Search */}
          <div className="flex items-center gap-gutter-md lg:gap-gutter-lg min-w-0 flex-1">
            <nav aria-label="Breadcrumb" className="flex items-center gap-gutter-xs shrink-0">
              <Link
                href="/dashboard"
                className="font-body text-body-md text-on-surface-variant hover:text-on-surface transition-colors duration-state-change ease-state-change rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              >
                PatchLine
              </Link>
              {pathSegments.map((seg, i) => {
                const isLast = i === pathSegments.length - 1;
                const label = SEGMENT_LABELS[seg] ?? seg;
                const href = '/' + pathSegments.slice(0, i + 1).join('/');
                return (
                  <span key={`${seg}-${i}`} className="flex items-center gap-gutter-xs">
                    <span className="material-symbols-outlined text-body-md text-on-surface-variant" aria-hidden="true">
                      chevron_right
                    </span>
                    {isLast ? (
                      <span className="capitalize font-body text-label-lg text-on-surface">
                        {label}
                      </span>
                    ) : (
                      <Link
                        href={href}
                        className="capitalize font-body text-body-md text-on-surface-variant hover:text-on-surface transition-colors duration-state-change ease-state-change rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                      >
                        {label}
                      </Link>
                    )}
                  </span>
                );
              })}
            </nav>

            {/* Global Search Field */}
            <div className="flex-1 max-w-sm">
              <CommandSearch />
            </div>
          </div>

          {/* Right: Theme toggle, Notification Bell, Log out */}
          <div className="flex items-center gap-gutter-sm shrink-0">
            <ThemeToggle variant="stitch" />
            <NotificationBell />
            <button
              type="button"
              onClick={handleLogout}
              title="Log out to landing page"
              aria-label="Log out of application"
              className="inline-flex items-center gap-gutter-xs px-gutter-sm sm:px-gutter-md py-gutter-xs rounded-DEFAULT bg-surface-container-high border border-outline text-on-surface-variant hover:text-on-surface hover:border-accent transition-colors duration-state-change ease-state-change focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            >
              <span className="material-symbols-outlined text-body-md" aria-hidden="true">
                logout
              </span>
              <span className="font-body text-label-lg text-on-surface hidden sm:inline">
                Log out
              </span>
            </button>
          </div>
        </header>

        {/* Main Scrolling Content */}
        <main
          id="main-content"
          className="flex-1 w-full max-w-[1180px] mx-auto px-gutter-md md:px-gutter-lg pt-gutter-lg pb-24 md:pb-gutter-xl animate-fade-in"
        >
          {children}
        </main>
      </div>

      {/* Mobile Bottom Tab Bar (< md) */}
      <nav
        aria-label="Mobile navigation"
        className="md:hidden fixed bottom-0 inset-x-0 z-30 h-14 bg-surface-container border-t border-outline flex items-center justify-around px-gutter-sm"
      >
        {MOBILE_NAV.map(({ href, label, icon }) => {
          const active = isRouteActive(pathname, href);
          return (
            <Link
              key={href}
              href={href}
              aria-label={label}
              aria-current={active ? 'page' : undefined}
              className={`w-10 h-10 rounded-DEFAULT flex items-center justify-center transition-colors duration-state-change ease-state-change focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ${
                active
                  ? 'bg-surface-container-high border border-primary text-accent'
                  : 'text-on-surface-variant hover:text-on-surface border border-transparent'
              }`}
            >
              <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                {icon}
              </span>
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
