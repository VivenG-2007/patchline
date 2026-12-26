'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useTheme } from '@/context/ThemeContext';
import StarBorderButton from './StarBorderButton';
import PipelineCards from './PipelineCards';

export default function Hero() {
  const { resolvedTheme } = useTheme();
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  const isLight = mounted && resolvedTheme === 'light';

  return (
    <main className="relative z-10 flex-1 w-full max-w-[1200px] mx-auto px-gutter-lg pt-section pb-section flex flex-col items-center justify-center text-center">
      {/* Status Pill Badge */}
      <span
        data-component-id="badge-status"
        data-component-type="badge"
        data-component-variant="status"
        role="status"
        className="landing-status-badge inline-flex items-center gap-gutter-sm px-gutter-md py-gutter-xs rounded-full border border-outline font-label text-label-sm"
      >
        <span className="landing-status-dot w-2 h-2 rounded-full shrink-0" aria-hidden="true" />
        <span data-design-text-token="label-sm">PatchLine Autonomous Remediation Engine v2.0 Live</span>
      </span>

      {/* Headline */}
      <h1
        data-design-text-token="display-lg"
        className="font-headline text-display-lg-mobile md:text-display-lg text-on-surface text-balance mt-gutter-lg"
      >
        Find it. <span className="text-accent">Fix it.</span> Verify it. <span className="text-accent">Ship it.</span>
      </h1>

      {/* Subheadline */}
      <p
        data-design-text-token="body-lg"
        className="landing-subheadline font-body text-body-lg max-w-2xl text-pretty mt-gutter-md"
      >
        Autonomous vulnerability discovery, GPT-4.1 mini isolated patch synthesis, and deterministic regression verification for modern engineering teams.
      </p>

      {/* Hero CTA Buttons */}
      <div className="flex flex-wrap items-center justify-center gap-gutter-md mt-gutter-xl">
        <StarBorderButton
          id="btn-launch-scanner"
          href="/login?mode=register"
          data-component-id="button-with-icon"
          data-component-type="button"
          data-component-variant="with-icon"
          color="var(--landing-star-launch-color)"
          trailColor="var(--landing-star-launch-trail)"
          duration={4}
          radius={8}
          startCorner="top-right"
          light={isLight}
          trailLength={0.3}
          glow={isLight ? 0.5 : 0.6}
          className="landing-hero-primary-btn inline-flex items-center justify-center gap-gutter-sm px-gutter-lg py-gutter-sm rounded-DEFAULT bg-surface-container text-on-surface border border-outline font-body text-label-lg transition-colors duration-state-change ease-state-change hover:bg-surface-container-high focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
        >
          <span data-design-text-token="label-lg">Launch Free Scanner</span>
          <span className="material-symbols-outlined text-label-lg text-on-surface" aria-hidden="true">
            arrow_forward
          </span>
        </StarBorderButton>

        <Link
          href="/login"
          data-component-id="button-secondary"
          data-component-type="button"
          data-component-variant="secondary"
          className="landing-hero-secondary-btn inline-flex items-center justify-center gap-gutter-sm px-gutter-lg py-gutter-sm rounded-DEFAULT bg-surface-container text-on-surface border border-outline font-body text-label-lg transition-colors duration-state-change ease-state-change hover:bg-surface-container-high focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
        >
          <span data-design-text-token="label-lg">Sign In to Console</span>
        </Link>
      </div>

      <PipelineCards />
    </main>
  );
}
