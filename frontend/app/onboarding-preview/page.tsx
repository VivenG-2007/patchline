'use client';

import { Suspense, useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import LoadingScreen from '@/components/LoadingScreen';
import AuthShell from '@/components/auth/AuthShell';
import OnboardingStepper, { OnboardingStep } from '@/components/onboarding/OnboardingStepper';
import OnboardingCard from '@/components/onboarding/OnboardingCard';
import GithubStep from '@/components/onboarding/GithubStep';
import JiraStep from '@/components/onboarding/JiraStep';
import ReadyStep from '@/components/onboarding/ReadyStep';

function OnboardingPreviewInner() {
  const router = useRouter();
  const params = useSearchParams();

  const [step, setStep] = useState<OnboardingStep>(1);
  const [githubConnected, setGithubConnected] = useState(false);
  const [jiraConnected, setJiraConnected] = useState(false);
  const [oauthError, setOauthError] = useState<string | null>(null);
  const [launching, setLaunching] = useState(false);

  useEffect(() => {
    const stepParam = Number(params.get('step'));
    if (stepParam === 1 || stepParam === 2 || stepParam === 3) {
      setStep(stepParam as OnboardingStep);
    } else {
      setStep(1);
    }
    setGithubConnected(params.get('gh') === '1');
    setJiraConnected(params.get('jira') === '1');
    setOauthError(params.get('error'));
  }, [params]);

  const navigatePreview = (
    nextStep: OnboardingStep,
    nextGh = githubConnected,
    nextJira = jiraConnected,
    nextErr: string | null = null
  ) => {
    const q = new URLSearchParams();
    q.set('step', String(nextStep));
    if (nextGh) q.set('gh', '1');
    if (nextJira) q.set('jira', '1');
    if (nextErr) q.set('error', nextErr);
    router.replace(`/onboarding-preview?${q.toString()}`);
  };

  if (launching) {
    return (
      <LoadingScreen
        title="Finalizing Account Setup…"
        subtitle="Configuring security scanners & initializing workspace telemetry."
        durationMs={2400}
        onComplete={() => setLaunching(false)}
      />
    );
  }

  const headingId =
    step === 1
      ? 'onboarding-step1-heading'
      : step === 2
      ? 'onboarding-step2-heading'
      : 'onboarding-step3-heading';

  return (
    <>
      <AuthShell
        mode="onboarding"
        maxWidthClass="max-w-[464px]"
        aboveCard={<OnboardingStepper step={step} />}
      >
        <OnboardingCard ariaLabelledBy={headingId}>
          <div key={`${step}-${githubConnected}-${jiraConnected}-${oauthError ?? ''}`} className="onboarding-step-enter">
            {step === 1 && (
              <GithubStep
                connected={githubConnected}
                connectHref="/onboarding-preview?step=2&gh=1"
                oauthError={oauthError}
                onSkip={() => navigatePreview(2, false, jiraConnected, null)}
                onContinue={() => navigatePreview(2, githubConnected, jiraConnected, null)}
              />
            )}

            {step === 2 && (
              <JiraStep
                githubConnected={githubConnected}
                jiraConnected={jiraConnected}
                connectHref={`/onboarding-preview?step=3&gh=${githubConnected ? '1' : '0'}&jira=1`}
                oauthError={oauthError}
                onSkip={() => navigatePreview(3, githubConnected, false, null)}
                onContinue={() => navigatePreview(3, githubConnected, jiraConnected, null)}
              />
            )}

            {step === 3 && (
              <ReadyStep
                githubConnected={githubConnected}
                jiraConnected={jiraConnected}
                oauthError={oauthError}
                onLaunch={() => setLaunching(true)}
              />
            )}
          </div>
        </OnboardingCard>
      </AuthShell>

      <div
        role="region"
        aria-label="Preview controls"
        className="auth-theme fixed bottom-4 left-1/2 -translate-x-1/2 z-30 flex items-center gap-1.5 px-2 py-1.5 rounded-full bg-surface-container/85 backdrop-blur-md border border-outline shadow-lg font-label text-label-sm"
      >
        <button
          type="button"
          onClick={() => navigatePreview(1, false, false, null)}
          className={`px-3 py-1 rounded-full transition-colors cursor-pointer ${
            step === 1
              ? 'bg-primary text-on-primary'
              : 'text-on-surface-variant hover:text-on-surface hover:bg-surface-container-high'
          }`}
        >
          Step 1
        </button>
        <button
          type="button"
          onClick={() => navigatePreview(2, true, false, null)}
          className={`px-3 py-1 rounded-full transition-colors cursor-pointer ${
            step === 2
              ? 'bg-primary text-on-primary'
              : 'text-on-surface-variant hover:text-on-surface hover:bg-surface-container-high'
          }`}
        >
          Step 2
        </button>
        <button
          type="button"
          onClick={() => navigatePreview(3, true, true, null)}
          className={`px-3 py-1 rounded-full transition-colors cursor-pointer ${
            step === 3
              ? 'bg-primary text-on-primary'
              : 'text-on-surface-variant hover:text-on-surface hover:bg-surface-container-high'
          }`}
        >
          Step 3
        </button>
        <span aria-hidden="true" className="w-px h-4 bg-outline mx-0.5" />
        <button
          type="button"
          onClick={() =>
            navigatePreview(
              step,
              githubConnected,
              jiraConnected,
              oauthError ? null : 'access_denied'
            )
          }
          className={`px-3 py-1 rounded-full transition-colors cursor-pointer ${
            oauthError
              ? 'bg-error-container text-on-error-container border border-error/35'
              : 'text-on-surface-variant hover:text-on-surface hover:bg-surface-container-high'
          }`}
        >
          {oauthError ? 'Clear Error' : 'Toggle Error'}
        </button>
      </div>
    </>
  );
}

export default function OnboardingPreviewPage() {
  return (
    <Suspense fallback={null}>
      <OnboardingPreviewInner />
    </Suspense>
  );
}
