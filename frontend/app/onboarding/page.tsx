'use client';

import { Suspense, useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';
import { githubApi, jiraApi, getConnectionStatus } from '@/lib/api';
import LoadingScreen from '@/components/LoadingScreen';
import AuthShell from '@/components/auth/AuthShell';
import OnboardingStepper, { OnboardingStep } from '@/components/onboarding/OnboardingStepper';
import OnboardingCard from '@/components/onboarding/OnboardingCard';
import GithubStep from '@/components/onboarding/GithubStep';
import JiraStep from '@/components/onboarding/JiraStep';
import ReadyStep from '@/components/onboarding/ReadyStep';

function OnboardingInner() {
  const router = useRouter();
  const params = useSearchParams();
  const { user, loading: authLoading } = useAuth();

  const [resolving, setResolving] = useState(true);
  const [step, setStep] = useState<OnboardingStep>(1);
  const [githubConnected, setGithubConnected] = useState(false);
  const [jiraConnected, setJiraConnected] = useState(false);
  const [launching, setLaunching] = useState(false);

  const oauthError = params.get('error');

  useEffect(() => {
    if (!authLoading && !user) router.push('/login');
  }, [authLoading, user, router]);

  useEffect(() => {
    if (!user) return;
    getConnectionStatus().then(({ githubConnected, jiraConnected }) => {
      setGithubConnected(githubConnected);
      setJiraConnected(jiraConnected);

      const stepParam = Number(params.get('step'));
      if (stepParam === 1 || stepParam === 2 || stepParam === 3) {
        setStep(stepParam as OnboardingStep);
      } else if (!githubConnected) {
        setStep(1);
      } else if (!jiraConnected) {
        setStep(2);
      } else {
        setStep(3);
      }
      setResolving(false);
    });
  }, [user, params]);

  if (launching) {
    return (
      <LoadingScreen
        title="Finalizing Account Setup…"
        subtitle="Configuring security scanners & initializing workspace telemetry."
        durationMs={2400}
        onComplete={() => router.push('/dashboard')}
      />
    );
  }

  if (!authLoading && !user) return null;

  const isLoading = authLoading || resolving;

  const goToStep = (s: OnboardingStep) => {
    setStep(s);
    router.replace(`/onboarding?step=${s}`);
  };

  const headingId =
    step === 1
      ? 'onboarding-step1-heading'
      : step === 2
      ? 'onboarding-step2-heading'
      : 'onboarding-step3-heading';

  return (
    <AuthShell
      mode="onboarding"
      maxWidthClass="max-w-[464px]"
      aboveCard={isLoading ? null : <OnboardingStepper step={step} />}
    >
      <OnboardingCard ariaLabelledBy={isLoading ? undefined : headingId}>
        {isLoading ? (
          <div className="flex items-center justify-center py-12" role="status" aria-label="Loading onboarding">
            <div className="w-2.5 h-2.5 rounded-full bg-accent pulse-dot" />
          </div>
        ) : (
          <div key={step} className="onboarding-step-enter">
            {step === 1 && (
              <GithubStep
                connected={githubConnected}
                connectHref={githubApi.connectUrl('/onboarding?step=2')}
                oauthError={oauthError}
                onSkip={() => goToStep(2)}
                onContinue={() => goToStep(2)}
              />
            )}

            {step === 2 && (
              <JiraStep
                githubConnected={githubConnected}
                jiraConnected={jiraConnected}
                connectHref={jiraApi.connectUrl('/onboarding?step=3')}
                oauthError={oauthError}
                onSkip={() => goToStep(3)}
                onContinue={() => goToStep(3)}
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
        )}
      </OnboardingCard>
    </AuthShell>
  );
}

export default function OnboardingPage() {
  return (
    <Suspense fallback={null}>
      <OnboardingInner />
    </Suspense>
  );
}
