'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import ParticleRaysLoader from '@/components/auth/ParticleRaysLoader';
import ProgressDial from '@/components/onboarding/ProgressDial';
import SetupTerminal from '@/components/onboarding/SetupTerminal';
import SetupStatusRow from '@/components/onboarding/SetupStatusRow';

interface LoadingScreenProps {
  title?: string;
  subtitle?: string;
  steps?: string[];
  durationMs?: number;
  onComplete?: () => void;
}

const DEFAULT_STEPS = [
  'Initializing PatchLine engine...',
  'Authenticating workspace credentials...',
  'Connecting to Elasticsearch telemetry node...',
  'Resolving multi-repo compliance rules...',
  'Loading AST scanner & GPT-4.1 mini pipeline...',
];

const HOLD_COMPLETE_MS = 900;

export default function LoadingScreen({
  title = 'Initializing Workspace…',
  subtitle = 'Verifying session credentials, establishing telemetry socket & loading workspace.',
  steps = DEFAULT_STEPS,
  durationMs = 2200,
  onComplete,
}: LoadingScreenProps) {
  const workSteps = useMemo(() => {
    const cleaned = steps.filter((s) => !/^workspace ready\b/i.test(s.trim()));
    return cleaned.length > 0 ? cleaned : DEFAULT_STEPS;
  }, [steps]);

  const [progress, setProgress] = useState(0);
  const onCompleteRef = useRef(onComplete);
  const elapsedRef = useRef(0);
  const lastRef = useRef<number | null>(null);
  const lastMilestoneRef = useRef(0);
  const rafRef = useRef<number | null>(null);
  const holdTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const completedRef = useRef(false);

  useEffect(() => {
    onCompleteRef.current = onComplete;
  }, [onComplete]);

  useEffect(() => {
    let disposed = false;
    const safeDuration = Math.max(100, durationMs);

    const scheduleComplete = () => {
      if (completedRef.current) return;
      completedRef.current = true;
      holdTimerRef.current = setTimeout(() => {
        if (!disposed) onCompleteRef.current?.();
      }, HOLD_COMPLETE_MS);
    };

    const tick = (now: number) => {
      rafRef.current = null;
      if (disposed || document.hidden) return;

      const dt = lastRef.current !== null ? Math.min(100, Math.max(0, now - lastRef.current)) : 0;
      lastRef.current = now;
      elapsedRef.current = Math.min(safeDuration, elapsedRef.current + dt);

      const pct = Math.min(100, (elapsedRef.current / safeDuration) * 100);
      // Commit discrete milestones so the dial glides smoothly via refs without per-frame React re-renders
      const milestone = pct >= 100 ? 100 : Math.floor(pct / 10) * 10;
      if (milestone > lastMilestoneRef.current) {
        lastMilestoneRef.current = milestone;
        setProgress(milestone);
      }

      if (elapsedRef.current < safeDuration) {
        rafRef.current = requestAnimationFrame(tick);
      } else {
        scheduleComplete();
      }
    };

    const onVisibilityChange = () => {
      if (document.hidden) {
        if (rafRef.current !== null) {
          cancelAnimationFrame(rafRef.current);
          rafRef.current = null;
        }
        lastRef.current = null;
      } else if (!completedRef.current && rafRef.current === null) {
        lastRef.current = null;
        rafRef.current = requestAnimationFrame(tick);
      }
    };

    document.addEventListener('visibilitychange', onVisibilityChange, { passive: true });
    if (!document.hidden && !completedRef.current) {
      rafRef.current = requestAnimationFrame(tick);
    }

    return () => {
      disposed = true;
      document.removeEventListener('visibilitychange', onVisibilityChange);
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
      if (holdTimerRef.current !== null) {
        clearTimeout(holdTimerRef.current);
        holdTimerRef.current = null;
      }
    };
  }, [durationMs]);

  const activeStep = Math.min(
    workSteps.length,
    Math.max(1, Math.floor((progress / 100) * workSteps.length) + 1)
  );

  return (
    <div className="auth-theme setup-theme relative min-h-[100dvh] w-full overflow-hidden bg-surface text-on-surface font-body antialiased flex flex-col">
      <ParticleRaysLoader interactive={false} />

      {/* Centered Setup Column (nudged 24px above true center on desktop) */}
      <main className="relative z-10 flex-1 w-full flex items-center justify-center p-4 sm:p-6">
        <div className="w-full max-w-[440px] flex flex-col items-center gap-6 md:-translate-y-6">
          <ProgressDial value={progress} />

          <div className="flex flex-col items-center gap-2 text-center">
            <h1
              className="font-body text-headline-lg-mobile font-bold tracking-tight text-on-surface text-balance"
              data-design-text-token="headline-lg-mobile"
            >
              {title}
            </h1>
            <p
              className="font-body text-body-md text-on-surface-variant text-pretty"
              data-design-text-token="body-md"
            >
              {subtitle}
            </p>
          </div>

          <SetupTerminal steps={workSteps} progress={progress} />

          <SetupStatusRow
            progress={progress}
            activeStep={activeStep}
            totalSteps={workSteps.length}
          />
        </div>
      </main>
    </div>
  );
}
