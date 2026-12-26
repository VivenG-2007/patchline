'use client';

import React from 'react';

export type SimilarPastFix = {
  similarity: number;
  title?: string;
  category?: string;
  severity?: string;
  file?: string;
  fixSummary?: string;
  verified: boolean;
};

export interface RagMemoryTraceProps {
  /** Whether the backend has RAG memory switched on */
  ragMemoryEnabled?: boolean;
  /** In-flight fix phase for this finding, or null once settled */
  phase?: 'QUEUED' | 'PROCESSING' | 'VERIFIED' | 'FAILED' | 'NEEDS_REVIEW' | null;
  /** Set once the fix call returns (verified or needs-review) */
  settled?: boolean;
  similarPastFixes?: SimilarPastFix[];
  className?: string;
}

/**
 * Traces the Chroma Cloud RAG memory pipeline for this finding:
 *   1. Recall — Semantic similarity search across historical finding/fix vectors
 *   2. Augment — Prior art injected into GPT-4.1 mini patch prompt
 *   3. Remember — Verified outcome indexed back to Chroma vector collection
 */
export default function RagMemoryTrace({
  ragMemoryEnabled = true,
  phase = null,
  settled = false,
  similarPastFixes = [],
  className = '',
}: RagMemoryTraceProps) {
  if (!ragMemoryEnabled) return null;

  const recalling = phase === 'QUEUED' || phase === 'PROCESSING';
  const hasSimilar = (similarPastFixes?.length ?? 0) > 0;

  if (!recalling && !settled && !hasSimilar) return null;

  return (
    <div
      className={`font-code text-code-sm rounded-md border border-outline bg-surface-container-high p-4 space-y-3 ${className}`}
    >
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-outline pb-2">
        <div className="flex items-center gap-2 text-soft-accent font-semibold text-label-sm tracking-wider uppercase">
          <span className="material-symbols-outlined text-body-md text-accent animate-pulse" aria-hidden="true">
            neurology
          </span>
          <span>Chroma Cloud · RAG Memory Trace</span>
        </div>
        <span className="font-label text-label-sm px-2 py-0.5 rounded-sm bg-primary/15 text-soft-accent border border-primary/40">
          Vector Recall &amp; Augment
        </span>
      </div>

      {/* Step 1: Semantic Recall */}
      <div className="flex items-start gap-2.5">
        {recalling ? (
          <span
            className="material-symbols-outlined text-body-md text-accent mt-0.5 shrink-0 motion-safe:animate-spin"
            aria-hidden="true"
          >
            progress_activity
          </span>
        ) : (
          <span
            className="material-symbols-outlined text-body-md text-success mt-0.5 shrink-0"
            aria-hidden="true"
          >
            check
          </span>
        )}
        <div className="flex-1 min-w-0 space-y-1.5">
          <div className="flex flex-wrap items-center gap-1.5 text-on-surface font-semibold">
            <span>Step 1: Semantic Vector Recall</span>
            <span className="text-on-surface-variant font-normal">(Collection: finding_memory)</span>
          </div>

          {recalling ? (
            <p className="text-on-surface-variant font-body text-body-md">
              Querying Chroma Cloud embeddings for past fixes with matching vulnerability patterns…
            </p>
          ) : hasSimilar ? (
            <div className="space-y-2 mt-1">
              <p className="text-on-surface-variant font-body text-body-md">
                Recalled{' '}
                <strong className="text-accent font-semibold">
                  {similarPastFixes.length} prior art match{similarPastFixes.length === 1 ? '' : 'es'}
                </strong>{' '}
                to guide patch synthesis:
              </p>
              <div className="space-y-2 pl-2 border-l-2 border-primary/50">
                {similarPastFixes.map((item, i) => (
                  <div
                    key={i}
                    className={`p-2.5 rounded-DEFAULT border space-y-1.5 ${
                      item.verified
                        ? 'bg-success-container border-success/30'
                        : 'bg-error-container border-error/30'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-1.5">
                      <span
                        className={`font-label text-label-sm uppercase tracking-wide px-1.5 py-0.5 rounded-sm ${
                          item.verified
                            ? 'bg-success-container text-on-success-container border border-success/30'
                            : 'bg-error-container text-on-error-container border border-error/30'
                        }`}
                      >
                        {item.verified ? '✓ Verified Successful Patch' : '✗ Failed / Unverified — Strategy Avoided'}
                      </span>
                      <span className="font-label text-label-sm px-1.5 py-0.5 rounded-sm bg-surface-container border border-outline text-accent tabular-nums">
                        {Math.round(item.similarity * 100)}% match
                      </span>
                    </div>
                    <div className="text-on-surface font-body text-label-lg truncate">
                      &ldquo;{item.title}&rdquo;
                    </div>
                    {item.file && (
                      <div className="text-on-surface-variant truncate">
                        File: {item.file}
                        {item.category ? ` · ${item.category}` : ''}
                      </div>
                    )}
                    {item.fixSummary && (
                      <div
                        className={`p-2 rounded-sm border bg-surface-container ${
                          item.verified
                            ? 'text-on-surface-variant border-success/25'
                            : 'text-on-error-container border-error/25'
                        }`}
                      >
                        <span className="font-semibold">
                          {item.verified ? 'Strategy: ' : 'Failed strategy (do not repeat): '}
                        </span>
                        {item.fixSummary}
                      </div>
                    )}
                    {!item.verified && (
                      <div className="text-on-error-container italic">
                        ⚠ AI instructed to avoid repeating this patch strategy.
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <p className="text-on-surface-variant font-body text-body-md">
              No previous occurrences in vector database — first time encountering this vulnerability signature.
            </p>
          )}
        </div>
      </div>

      {/* Step 2: Prompt Augmentation */}
      {(recalling || settled || hasSimilar) && (
        <div className="flex items-start gap-2.5 pt-2 border-t border-outline">
          <span
            className={`material-symbols-outlined text-body-md mt-0.5 shrink-0 text-accent ${
              recalling ? 'animate-pulse' : ''
            }`}
            aria-hidden="true"
          >
            auto_awesome
          </span>
          <div className="flex-1 min-w-0">
            <div className="text-on-surface font-semibold">
              Step 2: GPT-4.1 mini Prompt Context Augmentation
            </div>
            <p className="text-on-surface-variant font-body text-body-md mt-0.5">
              {hasSimilar
                ? 'Synthesizer prompt injected with verified AST transformations from prior art.'
                : 'Zero-shot high-context remediation prompt dispatched to GPT-4.1 mini engine.'}
            </p>
          </div>
        </div>
      )}

      {/* Step 3: Remember */}
      {settled && (
        <div className="flex items-start gap-2.5 pt-2 border-t border-outline">
          <span
            className="material-symbols-outlined text-body-md text-success mt-0.5 shrink-0"
            aria-hidden="true"
          >
            check
          </span>
          <div className="flex-1 min-w-0">
            <div className="text-on-surface font-semibold flex items-center gap-1.5">
              <span>Step 3: Outcome Indexed to Chroma Memory</span>
              <span className="material-symbols-outlined text-body-md text-accent" aria-hidden="true">
                database
              </span>
            </div>
            <p className="text-on-surface-variant font-body text-body-md mt-0.5">
              Patch outcome and verification metadata embedded to Chroma Cloud for future automated recall.
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
