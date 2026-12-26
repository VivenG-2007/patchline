'use client';

import { useState } from 'react';
import { Loader2 } from 'lucide-react';
import SuccessBanner from './SuccessBanner';
import StarBorderButton from '@/components/landing/StarBorderButton';
import { useTheme } from '@/context/ThemeContext';

interface JiraStepProps {
  githubConnected: boolean;
  jiraConnected: boolean;
  connectHref: string;
  oauthError: string | null;
  onSkip: () => void;
  onContinue: () => void;
}

export default function JiraStep({
  githubConnected,
  jiraConnected,
  connectHref,
  oauthError,
  onSkip,
  onContinue,
}: JiraStepProps) {
  const [connecting, setConnecting] = useState(false);
  const { resolvedTheme } = useTheme();
  const isLight = resolvedTheme === 'light';

  return (
    <div>
      {oauthError ? (
        <SuccessBanner tone="error" message={`Connection failed: ${oauthError}`} className="mb-5" />
      ) : githubConnected ? (
        <SuccessBanner message="GitHub connected successfully." className="mb-5" />
      ) : null}

      <p
        data-design-text-token="label-sm"
        className="auth-eyebrow font-label text-label-sm uppercase tracking-widest mb-2.5"
      >
        STEP 2 OF 2 · TICKETING
      </p>

      <h1
        id="onboarding-step2-heading"
        data-design-text-token="headline-lg-mobile"
        className="font-headline text-headline-lg-mobile font-bold text-on-surface mb-2.5"
      >
        Connect Atlassian Jira
      </h1>

      <p
        data-design-text-token="body-md"
        className="font-body text-body-md text-on-surface-variant mb-6 leading-relaxed"
      >
        Optional — PatchLine automatically creates tracked Jira issue tickets for discovered high-severity vulnerabilities.
      </p>

      {jiraConnected ? (
        <>
          <SuccessBanner message="Jira connected successfully." className="mb-4" />
          <StarBorderButton
            type="button"
            onClick={onContinue}
            color="var(--landing-star-launch-color)"
            trailColor="var(--landing-star-launch-trail)"
            duration={4}
            radius={8}
            startCorner="top-right"
            light={isLight}
            trailLength={0.3}
            glow={isLight ? 0.5 : 0.65}
            className="landing-hero-primary-btn w-full h-11 inline-flex items-center justify-center gap-2 rounded-DEFAULT bg-surface-container text-on-surface border border-outline font-body font-semibold text-label-lg hover:bg-surface-container-high active:scale-[0.99] transition-all duration-state-change ease-state-change"
          >
            <span>Continue to Next Step</span>
            <span className="material-symbols-outlined text-label-lg" aria-hidden="true">
              arrow_forward
            </span>
          </StarBorderButton>
        </>
      ) : (
        <>
          <StarBorderButton
            id="btn-connect-jira"
            href={connectHref}
            disabled={connecting}
            color="var(--landing-star-launch-color)"
            trailColor="var(--landing-star-launch-trail)"
            duration={4}
            radius={8}
            startCorner="top-right"
            light={isLight}
            trailLength={0.3}
            glow={isLight ? 0.5 : 0.65}
            onClick={(e) => {
              if (connecting) {
                e.preventDefault();
                return;
              }
              setConnecting(true);
            }}
            className={`landing-hero-primary-btn w-full h-11 inline-flex items-center justify-center gap-2.5 rounded-DEFAULT bg-surface-container text-on-surface border border-outline font-body font-semibold text-label-lg hover:bg-surface-container-high active:scale-[0.99] transition-all duration-state-change ease-state-change ${
              connecting ? 'opacity-70 pointer-events-none' : ''
            }`}
          >
            {connecting ? (
              <>
                <Loader2 size={16} className="animate-spin shrink-0" aria-hidden="true" />
                <span>Connecting...</span>
              </>
            ) : (
              <>
                <svg className="w-4 h-4 shrink-0 fill-current" viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M11.53 2c0 2.4 1.97 4.35 4.35 4.35h1.78v1.7c0 2.4 1.94 4.34 4.34 4.35V2.84a.84.84 0 0 0-.84-.84h-9.63ZM6.77 6.8a4.362 4.362 0 0 0 4.34 4.34h1.8v1.72a4.362 4.362 0 0 0 4.34 4.34V7.63a.84.84 0 0 0-.83-.83H6.77ZM2 11.6c0 2.4 1.95 4.34 4.35 4.35h1.78v1.72c.01 2.39 1.95 4.33 4.35 4.33v-9.57a.84.84 0 0 0-.84-.83H2Z" />
                </svg>
                <span>Connect Jira Cloud</span>
              </>
            )}
          </StarBorderButton>

          <div className="mt-5 text-center">
            <button
              type="button"
              onClick={onSkip}
              data-design-text-token="body-md"
              className="inline-flex items-center gap-1 font-body text-body-md text-on-surface-variant hover:text-on-surface transition-colors duration-state-change ease-state-change focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary rounded-DEFAULT px-2 py-1 cursor-pointer"
            >
              <span>Skip for now</span>
              <span aria-hidden="true">→</span>
            </button>
          </div>
        </>
      )}
    </div>
  );
}
