'use client';

import SuccessBanner from './SuccessBanner';
import StarBorderButton from '@/components/landing/StarBorderButton';
import { useTheme } from '@/context/ThemeContext';

interface ReadyStepProps {
  githubConnected: boolean;
  jiraConnected: boolean;
  oauthError: string | null;
  onLaunch: () => void;
}

export default function ReadyStep({
  githubConnected,
  jiraConnected,
  oauthError,
  onLaunch,
}: ReadyStepProps) {
  const { resolvedTheme } = useTheme();
  const isLight = resolvedTheme === 'light';

  let statusSummary = 'GitHub and Jira were skipped — you can connect them anytime from settings.';
  if (githubConnected && jiraConnected) {
    statusSummary = 'GitHub is active. Jira integration is enabled.';
  } else if (githubConnected && !jiraConnected) {
    statusSummary = 'GitHub is active. Jira was skipped.';
  } else if (!githubConnected && jiraConnected) {
    statusSummary = 'GitHub was skipped. Jira integration is enabled.';
  }

  return (
    <div>
      {oauthError ? (
        <SuccessBanner tone="error" message={`Connection failed: ${oauthError}`} className="mb-6" />
      ) : jiraConnected ? (
        <SuccessBanner message="Jira connected successfully." className="mb-6" />
      ) : null}

      <div className="text-center">
        <div className="onboarding-ready-tile w-12 h-12 rounded-md flex items-center justify-center mx-auto mb-5">
          <span className="material-symbols-outlined text-[24px] text-success" aria-hidden="true">
            check
          </span>
        </div>

        <h1
          id="onboarding-step3-heading"
          data-design-text-token="headline-lg-mobile"
          className="font-headline text-headline-lg-mobile font-bold text-on-surface mb-2"
        >
          Workspace Ready
        </h1>

        <p data-design-text-token="body-md" className="font-body text-body-md text-on-surface-variant mb-6">
          {statusSummary}
        </p>

        <StarBorderButton
          id="btn-launch-dashboard"
          type="button"
          onClick={onLaunch}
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
          <span>Launch Security Dashboard</span>
          <span className="material-symbols-outlined text-label-lg" aria-hidden="true">
            arrow_forward
          </span>
        </StarBorderButton>
      </div>
    </div>
  );
}
