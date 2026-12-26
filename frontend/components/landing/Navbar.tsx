'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useTheme } from '@/context/ThemeContext';
import { useAuth } from '@/context/AuthContext';
import StarBorderButton from './StarBorderButton';

export default function Navbar() {
  const { resolvedTheme, toggleTheme } = useTheme();
  const { user, logout } = useAuth();
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  const isLight = mounted && resolvedTheme === 'light';

  return (
    <header className="relative z-10 w-full landing-header">
      <div className="max-w-[1200px] mx-auto px-gutter-md sm:px-gutter-lg h-16 flex items-center justify-between gap-gutter-sm sm:gap-gutter-md">
        <Link
          href="/"
          className="flex items-center gap-gutter-sm shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary rounded-DEFAULT"
        >
          <span className="inline-flex items-center justify-center w-8 h-8 rounded-full landing-brand-icon">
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
          <a
            href="#product"
            data-design-text-token="body-md"
            className="font-body text-body-md text-on-surface-variant hover:text-on-surface transition-colors duration-state-change ease-state-change"
          >
            Product
          </a>
          <a
            href="#solutions"
            data-design-text-token="body-md"
            className="font-body text-body-md text-on-surface-variant hover:text-on-surface transition-colors duration-state-change ease-state-change"
          >
            Solutions
          </a>
          <a
            href="#docs"
            data-design-text-token="body-md"
            className="font-body text-body-md text-on-surface-variant hover:text-on-surface transition-colors duration-state-change ease-state-change"
          >
            Docs
          </a>
          <a
            href="#pricing"
            data-design-text-token="body-md"
            className="font-body text-body-md text-on-surface-variant hover:text-on-surface transition-colors duration-state-change ease-state-change"
          >
            Pricing
          </a>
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
              {isLight ? 'light_mode' : 'dark_mode'}
            </span>
          </button>

          {user ? (
            <>
              <button
                type="button"
                onClick={() => {
                  void logout();
                }}
                data-design-text-token="body-md"
                className="hidden sm:inline-block font-body text-body-md text-on-surface-variant hover:text-on-surface transition-colors duration-state-change ease-state-change cursor-pointer"
              >
                Log out
              </button>
              <StarBorderButton
                id="btn-start-scanning"
                href="/dashboard"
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
                <span data-design-text-token="label-lg">Dashboard</span>
              </StarBorderButton>
            </>
          ) : (
            <>
              <Link
                href="/login"
                data-design-text-token="body-md"
                className="hidden sm:inline-block font-body text-body-md text-on-surface-variant hover:text-on-surface transition-colors duration-state-change ease-state-change"
              >
                Sign in
              </Link>

              <StarBorderButton
                id="btn-start-scanning"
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
            </>
          )}
        </div>
      </div>
    </header>
  );
}
