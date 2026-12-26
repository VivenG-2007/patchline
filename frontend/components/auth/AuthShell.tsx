'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useTheme } from '@/context/ThemeContext';
import CubesBackgroundLoader from '@/components/landing/CubesBackgroundLoader';
import StarBorderButton from '@/components/landing/StarBorderButton';

interface AuthShellProps {
  mode: 'login' | 'register' | 'onboarding';
  maxWidthClass?: string;
  aboveCard?: React.ReactNode;
  children: React.ReactNode;
}

const NAV_LABELS = ['Product', 'Solutions', 'Docs', 'Pricing'] as const;

export default function AuthShell({
  mode,
  maxWidthClass = 'max-w-[432px]',
  aboveCard,
  children,
}: AuthShellProps) {
  const { resolvedTheme, toggleTheme } = useTheme();
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  const isLight = mounted && resolvedTheme === 'light';
  const themeIcon = isLight ? 'light_mode' : 'dark_mode';

  return (
    <div className="landing-theme auth-theme relative min-h-[100dvh] w-full overflow-x-hidden bg-surface text-on-surface font-body antialiased flex flex-col">
      <CubesBackgroundLoader />

      {/* Top Navigation Bar — matches landing page Navbar */}
      <header className="landing-header relative z-20 w-full">
        <div className="max-w-[1200px] mx-auto px-gutter-md sm:px-gutter-lg h-16 flex items-center justify-between gap-gutter-sm sm:gap-gutter-md">
          <Link
            href="/"
            className="flex items-center gap-gutter-sm shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary rounded-DEFAULT"
          >
            <span className="landing-brand-icon inline-flex items-center justify-center w-8 h-8 rounded-full">
              <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                shield
              </span>
            </span>
            <span className="flex items-baseline gap-gutter-xs">
              <span data-design-text-token="title-md" className="font-title text-title-md text-on-surface">
                PatchLine
              </span>
              <span data-design-text-token="label-md" className="font-label text-label-md text-accent">
                AI
              </span>
            </span>
          </Link>

          <nav aria-label="Primary" className="hidden md:flex items-center gap-gutter-xl">
            {NAV_LABELS.map((label) => (
              <Link
                key={label}
                href={`/#${label.toLowerCase()}`}
                data-design-text-token="body-md"
                className="font-body text-body-md text-on-surface-variant hover:text-on-surface transition-colors duration-state-change ease-state-change"
              >
                {label}
              </Link>
            ))}
          </nav>

          <div className="flex items-center gap-gutter-sm sm:gap-gutter-md shrink-0">
            <button
              data-component-id="button-icon"
              data-component-type="button"
              data-component-variant="icon"
              type="button"
              onClick={toggleTheme}
              aria-label="Toggle theme"
              className="inline-flex items-center justify-center w-9 h-9 rounded-full bg-surface-container text-on-surface-variant border border-outline transition-colors duration-state-change ease-state-change hover:text-on-surface hover:bg-surface-container-high focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary cursor-pointer"
            >
              <span className="material-symbols-outlined text-body-md" aria-hidden="true">
                {themeIcon}
              </span>
            </button>

            {mode === 'register' && (
              <Link
                href="/login"
                data-design-text-token="body-md"
                className="hidden sm:inline-block font-body text-body-md text-on-surface-variant hover:text-on-surface transition-colors duration-state-change ease-state-change focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary rounded-DEFAULT px-1"
              >
                Sign in
              </Link>
            )}
            {mode === 'login' && (
              <StarBorderButton
                href="/login?mode=register"
                data-component-id="button-primary"
                data-component-type="button"
                data-component-variant="primary"
                color="var(--landing-star-start-color)"
                trailColor="var(--landing-star-start-trail)"
                duration={5}
                radius={8}
                startCorner="bottom-left"
                light={false}
                trailLength={isLight ? 0.28 : 0.3}
                glow={isLight ? 0.55 : 0.6}
                className="landing-start-btn inline-flex items-center justify-center gap-gutter-sm px-gutter-md sm:px-gutter-lg py-gutter-sm rounded-DEFAULT font-body text-label-lg transition-colors duration-state-change ease-state-change focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
              >
                <span data-design-text-token="label-lg">Start Scanning</span>
              </StarBorderButton>
            )}
          </div>
        </div>
      </header>

      {/* Centered Auth Container Below Navbar */}
      <main className="relative z-10 flex-1 w-full flex flex-col items-center justify-center p-4 sm:p-6">
        <div className={`relative w-full ${maxWidthClass} md:-translate-y-4 animate-fade-rise-in`}>
          {/* Live Status Pill — matches landing page Hero */}
          <div className="flex justify-center mb-5">
            <span
              data-component-id="badge-status"
              data-component-type="badge"
              data-component-variant="status"
              role="status"
              className="landing-status-badge inline-flex items-center gap-gutter-sm px-gutter-md py-gutter-xs rounded-full border border-outline font-label text-label-sm"
            >
              <span className="landing-status-dot w-2 h-2 rounded-full shrink-0" aria-hidden="true" />
              <span data-design-text-token="label-sm">
                {mode === 'onboarding'
                  ? 'PatchLine Workspace Provisioning v2.0'
                  : 'PatchLine Autonomous Remediation Engine v2.0 Live'}
              </span>
            </span>
          </div>

          {aboveCard}

          {/* Card */}
          <div className="relative">{children}</div>
        </div>
      </main>
    </div>
  );
}
