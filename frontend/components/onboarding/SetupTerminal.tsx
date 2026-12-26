interface SetupTerminalProps {
  steps: string[];
  progress: number;
  completeMessage?: string;
}

export default function SetupTerminal({
  steps,
  progress,
  completeMessage = 'Workspace ready. Redirecting...',
}: SetupTerminalProps) {
  const isComplete = progress >= 100;
  const activeIndex = Math.min(
    Math.max(0, steps.length - 1),
    Math.floor((Math.min(100, Math.max(0, progress)) / 100) * steps.length)
  );

  return (
    <section aria-label="Initialization log" className="setup-terminal w-full rounded-lg overflow-hidden">
      {/* Header Bar */}
      <div className="setup-terminal-header px-4 py-2.5 flex items-center gap-3">
        <div className="flex items-center gap-1.5" aria-hidden="true">
          <span className="w-2.5 h-2.5 rounded-full setup-dot-red" />
          <span className="w-2.5 h-2.5 rounded-full setup-dot-amber" />
          <span className="w-2.5 h-2.5 rounded-full bg-success" />
        </div>
        <span
          className="font-label text-label-sm text-on-surface-variant tracking-wider"
          data-design-text-token="label-sm"
        >
          PATCHLINE_INITIALIZATION
        </span>
      </div>

      {/* Log Lines (fixed minimum height prevents layout jumps) */}
      <div className="p-4 flex flex-col gap-2.5 font-label text-label-sm min-h-[212px]">
        {steps.map((step, i) => {
          const isCompleted = isComplete || i < activeIndex;
          const isActive = !isComplete && i === activeIndex;
          if (!isCompleted && !isActive) return null;

          return (
            <div key={`${i}-${step}`} className="flex items-baseline justify-between gap-3">
              <span className={isActive ? 'text-on-surface' : 'text-on-surface-variant'}>
                <span className="setup-line-num mr-1.5">[{String(i + 1).padStart(2, '0')}]</span>
                <span data-design-text-token="label-sm">{step}</span>
              </span>
              {isCompleted ? (
                <span className="shrink-0 setup-success-text" data-design-text-token="label-sm">
                  OK
                </span>
              ) : (
                <span className="shrink-0 text-accent pulse-dot" data-design-text-token="label-sm">
                  ...
                </span>
              )}
            </div>
          );
        })}

        {isComplete && (
          <div className="flex items-baseline justify-between gap-3">
            <span className="setup-success-text">
              <span className="setup-line-num mr-1.5">[{String(steps.length + 1).padStart(2, '0')}]</span>
              <span data-design-text-token="label-sm">{completeMessage}</span>
            </span>
          </div>
        )}
      </div>
    </section>
  );
}
