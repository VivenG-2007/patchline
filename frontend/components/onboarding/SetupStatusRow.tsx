import { Loader2 } from 'lucide-react';

interface SetupStatusRowProps {
  progress: number;
  activeStep: number;
  totalSteps: number;
}

export default function SetupStatusRow({
  progress,
  activeStep,
  totalSteps,
}: SetupStatusRowProps) {
  const clamped = Math.min(100, Math.max(0, progress));
  const isComplete = clamped >= 100;

  return (
    <div className="w-full flex flex-col gap-2">
      <div className="w-full flex items-center justify-between gap-4 font-label text-label-sm text-on-surface-variant">
        <div className="flex items-center gap-2 min-w-0">
          {isComplete ? (
            <>
              <span
                className="material-symbols-outlined text-[16px] setup-success-text shrink-0"
                aria-hidden="true"
              >
                check_circle
              </span>
              <span role="status" className="truncate" data-design-text-token="label-sm">
                Setup complete
              </span>
            </>
          ) : (
            <>
              <Loader2 size={15} className="text-accent animate-spin shrink-0" aria-hidden="true" />
              <span className="truncate" data-design-text-token="label-sm">
                Loading Security Telemetry
              </span>
            </>
          )}
        </div>
        <span className="shrink-0 tabular-nums" data-design-text-token="label-sm">
          Step {isComplete ? totalSteps : activeStep} of {totalSteps}
        </span>
      </div>

      <div className="w-full h-[2px] rounded-full bg-outline overflow-hidden" aria-hidden="true">
        <div
          className="h-full rounded-full bg-primary transition-[width] duration-200 ease-out"
          style={{ width: `${clamped}%` }}
        />
      </div>
    </div>
  );
}
