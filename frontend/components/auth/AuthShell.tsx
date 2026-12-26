'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useTheme } from '@/context/ThemeContext';
import ParticleRaysLoader from './ParticleRaysLoader';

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
    <div className="auth-theme relative min-h-[100dvh] w-full overflow-x-hidden bg-surface text-on-surface font-body antialiased flex flex-col">
      <ParticleRaysLoader />

      {/* Top Navigation Bar */}
      <header className="auth-header relative z-20 w-full">
        <div className="max-w-[1200px] mx-auto px-gutter-md sm:px-gutter-lg h-16 flex items-center justify-between gap-gutter-sm sm:gap-gutter-md">
          <Link
            href="/"
            className="flex items-center gap-gutter-sm shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary rounded-DEFAULT"
          >
            <span className="auth-brand-icon inline-flex items-center justify-center w-8 h-8 rounded-full">
              <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                shield
              </span>
            </span>
            <span className="flex items-baseline gap-gutter-xs">
              <span data-design-text-token="title-md" className="font-title text-title-md text-on-surface">
                PatchLine
              </span>
              <span data-design-text-token="label-md" className="auth-brand-ai font-label text-label-md">
                AI
              </span>
            </span>
          </Link>

          <nav aria-label="Primary" className="hidden md:flex items-center gap-gutter-xl">
            {NAV_LABELS.map((label) => (
              <span
                key={label}
                data-design-text-token="body-md"
                className="auth-nav-label font-body text-body-md cursor-default select-none"
              >
                {label}
              </span>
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
              className="auth-toggle-btn inline-flex items-center justify-center w-9 h-9 rounded-full transition-colors duration-state-change ease-state-change focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary cursor-pointer"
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
              <Link
                href="/login?mode=register"
                data-component-id="button-primary"
                data-component-type="button"
                data-component-variant="primary"
                className="auth-nav-cta inline-flex items-center justify-center gap-gutter-sm px-gutter-md sm:px-gutter-lg py-gutter-sm rounded-DEFAULT bg-primary text-on-primary font-body text-label-lg transition-all duration-state-change ease-state-change hover:brightness-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
              >
                <span data-design-text-token="label-lg">Start Scanning</span>
              </Link>
            )}
          </div>
        </div>
      </header>

      {/* Centered Auth Container Below Navbar */}
      <main className="relative z-10 flex-1 w-full flex items-center justify-center p-4 sm:p-6">
        <div className={`relative w-full ${maxWidthClass} md:-translate-y-6`}>
          {/* Top-left Brand Mark + Mobile Theme Toggle */}
          <div className="flex items-center justify-between mb-4">
            <Link
              href="/"
              className="inline-flex items-center gap-2.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary rounded-DEFAULT"
            >
              <span className="auth-card-brand-icon inline-flex items-center justify-center w-8 h-8 rounded-full">
                <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                  shield
                </span>
              </span>
              <span className="flex items-baseline gap-1.5">
                <span data-design-text-token="title-md" className="font-title text-title-md font-semibold text-on-surface">
                  PatchLine
                </span>
                <span data-design-text-token="label-md" className="auth-brand-ai font-label text-label-md font-medium">
                  AI
                </span>
              </span>
            </Link>

            {/* Mobile-only Theme Toggle (moves to left of card on sm+) */}
            <button
              type="button"
              onClick={toggleTheme}
              aria-label="Toggle theme"
              className="auth-toggle-float-btn sm:hidden inline-flex items-center justify-center w-9 h-9 rounded-full transition-colors duration-state-change ease-state-change focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary cursor-pointer"
            >
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                {themeIcon}
              </span>
            </button>
          </div>

          {aboveCard}

          {/* Card + Desktop Left Theme Toggle */}
          <div className="relative">
            <button
              type="button"
              onClick={toggleTheme}
              aria-label="Toggle theme"
              className="auth-toggle-float-btn hidden sm:inline-flex items-center justify-center w-9 h-9 rounded-full transition-colors duration-state-change ease-state-change focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary absolute -left-14 top-1/2 -translate-y-1/2 cursor-pointer"
            >
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                {themeIcon}
              </span>
            </button>

            {children}
          </div>
        </div>
      </main>
    </div>
  );
}
