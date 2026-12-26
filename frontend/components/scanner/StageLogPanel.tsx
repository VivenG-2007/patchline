'use client';

import React, { useEffect, useMemo, useRef } from 'react';

interface StageLogPanelProps {
  stageId: number;
  stageSlug: string;
  engine: string;
  logs: string[];
  isLive: boolean;
}

const MAX_LOG_LINES = 200;

function StageLogPanelInner({ stageId, stageSlug, engine, logs, isLive }: StageLogPanelProps) {
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const pinnedToBottomRef = useRef(true);

  const visibleLogs = useMemo(() => {
    if (logs.length <= MAX_LOG_LINES) return logs;
    return logs.slice(logs.length - MAX_LOG_LINES);
  }, [logs]);

  const handleScroll = () => {
    const el = scrollRef.current;
    if (!el) return;
    pinnedToBottomRef.current = el.scrollHeight - el.scrollTop - el.clientHeight <= 24;
  };

  useEffect(() => {
    const el = scrollRef.current;
    if (!el || !pinnedToBottomRef.current) return;
    el.scrollTop = el.scrollHeight;
  }, [visibleLogs, isLive]);

  return (
    <div
      ref={scrollRef}
      onScroll={handleScroll}
      role="log"
      aria-live="off"
      aria-label={`Stage ${stageId} log output`}
      className="bg-surface border border-outline rounded-DEFAULT p-gutter-md font-code text-code-sm flex flex-col gap-gutter-xs max-h-48 overflow-y-auto animate-fade-rise-in"
    >
      <div className="flex flex-wrap items-center justify-between gap-gutter-sm pb-gutter-xs border-b border-outline">
        <span className="font-code text-code-sm text-on-surface-variant break-all">
          [LOG_STREAM] daemon://stage_{stageId}_{stageSlug.toLowerCase()}.log
        </span>
        {isLive && (
          <span className="inline-flex items-center gap-gutter-xs font-label text-label-sm text-accent">
            <span className="w-1.5 h-1.5 rounded-full bg-accent pulse-dot shrink-0" aria-hidden="true" />
            STREAMING
          </span>
        )}
      </div>

      <div className="pt-gutter-xs">
        <span className="inline-flex items-center gap-gutter-xs font-code text-code-sm text-soft-accent">
          <span className="w-1.5 h-1.5 rounded-full bg-accent shrink-0" aria-hidden="true" />
          {engine}
        </span>
      </div>

      {visibleLogs.length === 0 ? (
        <p className="font-code text-code-sm text-on-surface-variant py-2">
          No log lines recorded for this stage yet.
        </p>
      ) : (
        visibleLogs.map((line, idx) => (
          <p key={idx} className="font-code text-code-sm text-on-surface break-words">
            <span className="text-accent select-none">[{idx + 1}]</span> {line}
          </p>
        ))
      )}

      {isLive && (
        <p className="font-code text-code-sm text-accent flex items-center gap-1.5 animate-pulse">
          <span aria-hidden="true">&gt;</span>
          <span>executing in-process analysis…</span>
        </p>
      )}
    </div>
  );
}

const StageLogPanel = React.memo(StageLogPanelInner);
export default StageLogPanel;
