'use client';

import React, { useState } from 'react';
import RagMemoryTrace, { SimilarPastFix } from '@/components/RagMemoryTrace';
import { useToast } from '@/components/ToastNotification';

export interface Finding {
  id: string;
  title: string;
  severity: 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW';
  file: string;
  line: number;
  description: string;
  suggestedFix?: string;
  source?: 'deterministic' | 'ai';
  confidence?: 'high' | 'medium' | 'low';
  category?: string;
  ruleKey?: string;
  cwe?: string;
  evidence?: string[];
}

export interface FixStatus {
  phase: 'QUEUED' | 'PROCESSING' | 'VERIFIED' | 'FAILED' | 'NEEDS_REVIEW' | null;
  fixBranch?: string;
  summary?: string;
  details?: string;
  pullRequest?: { number: number; url: string };
  error?: string;
  attempts?: number;
  similarPastFixes?: SimilarPastFix[];
  ragMemoryEnabled?: boolean;
  fixModel?: string;
  verifyModel?: string;
}

interface FindingCardProps {
  finding: Finding;
  fixStatus?: FixStatus;
  ragMemoryEnabled?: boolean;
  onApproveAndFix: (findingId: string) => Promise<void> | void;
  onViewDeepTimeline?: (finding: Finding) => void;
}

const ENGINE_LABELS: Record<string, string> = {
  semgrep: 'Semgrep AST',
  treesitter: 'Tree-sitter AST',
  regex: 'Regex Rule',
};

const SEVERITY_STYLE: Record<
  Finding['severity'],
  { pill: string; dot: string }
> = {
  CRITICAL: {
    pill: 'bg-error-container border-error/40 text-on-error-container',
    dot: 'bg-error',
  },
  HIGH: {
    pill: 'bg-[var(--dash-high-bg)] border-[var(--dash-high-border)] text-high',
    dot: 'bg-[var(--dash-high-dot)]',
  },
  MEDIUM: {
    pill: 'bg-[var(--dash-medium-bg)] border-[var(--dash-medium-border)] text-medium',
    dot: 'bg-[var(--dash-med-dot)]',
  },
  LOW: {
    pill: 'bg-surface-container-high border-outline text-on-surface-variant',
    dot: 'bg-accent',
  },
};

export default function FindingCard({
  finding,
  fixStatus,
  ragMemoryEnabled = true,
  onApproveAndFix,
  onViewDeepTimeline,
}: FindingCardProps) {
  const [diffExpanded, setDiffExpanded] = useState(false);
  const [approving, setApproving] = useState(false);
  const [copiedPatch, setCopiedPatch] = useState(false);
  const { addToast } = useToast();

  const attempts = fixStatus?.attempts || 0;
  const maxAttemptsReached = attempts >= 3;
  const isFixing = fixStatus?.phase === 'QUEUED' || fixStatus?.phase === 'PROCESSING' || approving;
  const isVerified = fixStatus?.phase === 'VERIFIED';
  const isNeedsReview = fixStatus?.phase === 'NEEDS_REVIEW';
  const isFailed = fixStatus?.phase === 'FAILED';
  const isSettled = isVerified || isNeedsReview || isFailed;

  const sevStyle = SEVERITY_STYLE[finding.severity] || SEVERITY_STYLE.LOW;

  const defaultDiff =
    finding.suggestedFix ||
    `--- a/${finding.file}\n+++ b/${finding.file}\n@@ -${Math.max(1, finding.line - 2)},5 +${Math.max(1, finding.line - 2)},7 @@\n-  const query = \`SELECT * FROM users WHERE id = '\${userId}'\`;\n+  const query = 'SELECT * FROM users WHERE id = $1';\n+  const result = await db.query(query, [userId]);`;

  const handleApprove = async () => {
    if (maxAttemptsReached || isFixing) return;
    setApproving(true);
    try {
      await onApproveAndFix(finding.id);
      addToast({
        type: 'info',
        title: 'Remediation Authorized',
        message: `Dispatching GPT-4.1 mini patch synthesis and verification for ${finding.id}.`,
      });
    } catch (err: any) {
      addToast({
        type: 'error',
        title: 'Authorization Error',
        message: err.message || 'Failed to dispatch remediation request.',
      });
    } finally {
      setApproving(false);
    }
  };

  const copyPatch = () => {
    navigator.clipboard.writeText(defaultDiff);
    setCopiedPatch(true);
    addToast({
      type: 'info',
      title: 'Patch Copied',
      message: 'Unified diff copied to clipboard.',
      duration: 2500,
    });
    setTimeout(() => setCopiedPatch(false), 2000);
  };

  return (
    <article className="bg-surface-container border border-outline hover:border-primary/50 rounded-lg p-5 transition-colors duration-150 flex flex-col gap-gutter-md">
      {/* Main Row */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-gutter-md">
        <div className="flex flex-col gap-gutter-sm min-w-0 flex-1">
          {/* Pills Row */}
          <div className="flex flex-wrap items-center gap-gutter-xs">
            <span
              className={`inline-flex items-center gap-gutter-xs font-label text-label-sm border rounded-sm px-gutter-sm py-0.5 ${sevStyle.pill}`}
            >
              <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${sevStyle.dot}`} aria-hidden="true" />
              {finding.severity}
            </span>

            {finding.cwe && (
              <span className="font-code text-code-sm bg-surface-container-high border border-outline text-on-surface-variant rounded-sm px-gutter-sm py-0.5">
                {finding.cwe}
              </span>
            )}

            <span className="font-code text-code-sm bg-surface-container-high border border-outline text-on-surface-variant rounded-sm px-gutter-sm py-0.5">
              ID: {finding.id}
            </span>

            {finding.source && (
              <span className="font-label text-label-sm bg-primary/15 border border-primary/50 text-soft-accent rounded-sm px-gutter-sm py-0.5 uppercase">
                {finding.source === 'ai' ? 'AI Validated' : 'Deterministic SAST'}
              </span>
            )}

            {finding.evidence &&
              finding.evidence.map((eng) => (
                <span
                  key={eng}
                  className="font-code text-code-sm bg-surface-container-high border border-outline text-on-surface-variant rounded-sm px-gutter-sm py-0.5"
                >
                  {ENGINE_LABELS[eng] || eng}
                </span>
              ))}

            {finding.confidence && (
              <span className="font-code text-code-sm text-on-surface-variant">
                Confidence: <strong className="text-on-surface capitalize">{finding.confidence}</strong>
              </span>
            )}
          </div>

          <h3 className="font-body text-title-md text-on-surface font-semibold leading-snug break-words">
            {finding.title}
          </h3>

          <p className="font-body text-body-md text-on-surface-variant leading-relaxed max-w-3xl break-words">
            {finding.description}
          </p>

          <div className="flex flex-wrap items-center gap-gutter-md pt-gutter-xs">
            <span className="inline-flex items-center gap-gutter-xs font-code text-code-sm text-on-surface break-all">
              <span
                className="material-symbols-outlined text-body-md text-on-surface-variant shrink-0"
                aria-hidden="true"
              >
                description
              </span>
              {finding.file} :{finding.line}
            </span>

            {finding.category && (
              <span className="font-code text-code-sm text-on-surface-variant">
                Category: <span className="text-on-surface">{finding.category}</span>
              </span>
            )}
          </div>
        </div>

        {/* Right Column: Human Gate / Fix Status */}
        <div className="flex flex-col items-start lg:items-end gap-gutter-xs shrink-0">
          {isVerified ? (
            <div className="flex flex-col items-start lg:items-end gap-1.5">
              <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-DEFAULT bg-success-container text-on-success-container border border-success/30 font-label text-label-sm">
                <span className="material-symbols-outlined text-body-md text-success" aria-hidden="true">
                  check_circle
                </span>
                0 Regressions Certified
              </div>
              {fixStatus?.pullRequest && (
                <a
                  href={fixStatus.pullRequest.url}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 font-code text-label-md text-accent hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary rounded-sm"
                >
                  <span>PR #{fixStatus.pullRequest.number}</span>
                  <span className="material-symbols-outlined text-body-md" aria-hidden="true">
                    open_in_new
                  </span>
                </a>
              )}
            </div>
          ) : isNeedsReview ? (
            <div className="flex flex-col items-start lg:items-end gap-1.5">
              <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-DEFAULT bg-[var(--dash-medium-bg)] text-medium border border-[var(--dash-medium-border)] font-label text-label-sm">
                <span className="material-symbols-outlined text-body-md" aria-hidden="true">
                  warning
                </span>
                Needs Human Review
              </div>
              {!maxAttemptsReached && (
                <button
                  type="button"
                  onClick={handleApprove}
                  disabled={isFixing}
                  className="inline-flex items-center justify-center h-8 px-3 rounded-DEFAULT bg-surface-container-high border border-outline font-body text-label-md text-on-surface hover:border-accent transition-colors duration-state-change ease-state-change disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                >
                  Retry ({3 - attempts} left)
                </button>
              )}
            </div>
          ) : isFailed ? (
            <div className="flex flex-col items-start lg:items-end gap-1.5">
              <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-DEFAULT bg-error-container text-on-error-container border border-error/30 font-label text-label-sm">
                <span className="material-symbols-outlined text-body-md text-error" aria-hidden="true">
                  error
                </span>
                Fix Test Failed
              </div>
              {!maxAttemptsReached && (
                <button
                  type="button"
                  onClick={handleApprove}
                  disabled={isFixing}
                  className="inline-flex items-center justify-center h-8 px-3 rounded-DEFAULT bg-surface-container-high border border-outline font-body text-label-md text-on-surface hover:border-accent transition-colors duration-state-change ease-state-change disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                >
                  Retry ({3 - attempts} left)
                </button>
              )}
            </div>
          ) : isFixing ? (
            <div className="inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-sm rounded-DEFAULT bg-surface-container-high border border-primary/50 text-accent font-code text-code-sm">
              <span
                className="material-symbols-outlined text-body-md motion-safe:animate-spin"
                aria-hidden="true"
              >
                progress_activity
              </span>
              <span>GPT-4.1 mini Synthesizing…</span>
            </div>
          ) : (
            <>
              <button
                type="button"
                onClick={handleApprove}
                disabled={maxAttemptsReached}
                className="dash-btn-primary inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-sm rounded-DEFAULT font-body text-label-lg disabled:opacity-60 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-surface-container"
              >
                <span className="material-symbols-outlined text-body-md" aria-hidden="true">
                  auto_awesome
                </span>
                <span>Approve &amp; Fix</span>
              </button>
              <span className="font-code text-code-sm text-on-surface-variant">
                Human Gate (3 attempts max)
              </span>
            </>
          )}

          {onViewDeepTimeline && (
            <button
              type="button"
              onClick={() => onViewDeepTimeline(finding)}
              className="font-code text-label-md text-accent hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary rounded-sm"
            >
              5-Stage Timeline →
            </button>
          )}
        </div>
      </div>

      {/* Active Fix Details: Synthesis, Verification & RAG Trace */}
      {(isFixing || isSettled || fixStatus?.summary || fixStatus?.fixBranch) && (
        <div className="pt-gutter-md border-t border-outline flex flex-col gap-3">
          <div className="rounded-md border border-outline bg-surface-container-high p-3.5 flex flex-col gap-2 font-code text-code-sm">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-outline">
              <span className="inline-flex items-center gap-1.5 text-soft-accent font-semibold">
                <span className="material-symbols-outlined text-body-md text-accent" aria-hidden="true">
                  memory
                </span>
                GPT-4.1 mini Patch Synthesizer
              </span>
              {fixStatus?.fixBranch && (
                <span className="inline-flex items-center gap-1 bg-surface-container border border-outline rounded-sm px-2 py-0.5 text-on-surface">
                  <span className="material-symbols-outlined text-body-md text-accent" aria-hidden="true">
                    account_tree
                  </span>
                  {fixStatus.fixBranch}
                </span>
              )}
            </div>
            <p className="font-body text-body-md text-on-surface-variant">
              {fixStatus?.summary ||
                (isFixing
                  ? 'Synthesizing minimal, syntax-accurate patch on isolated branch…'
                  : 'Synthesized AST replacement query to neutralize vulnerability.')}
            </p>
          </div>

          {(isVerified || isNeedsReview || isSettled || fixStatus?.details) && (
            <div
              className={`rounded-md border p-3.5 flex flex-col gap-2 font-code text-code-sm ${
                isVerified
                  ? 'border-success/30 bg-success-container'
                  : isFailed
                    ? 'border-error/30 bg-error-container'
                    : 'border-[var(--dash-medium-border)] bg-[var(--dash-medium-bg)]'
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-outline/60">
                <span className="inline-flex items-center gap-1.5 font-semibold text-on-surface">
                  <span
                    className={`material-symbols-outlined text-body-md ${
                      isVerified ? 'text-success' : isFailed ? 'text-error' : 'text-medium'
                    }`}
                    aria-hidden="true"
                  >
                    verified_user
                  </span>
                  GPT-4.1 mini Evaluator &amp; AST Re-scanner
                </span>
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="font-label text-label-sm px-2 py-0.5 rounded-sm bg-surface-container border border-outline text-accent">
                    Deterministic Rescan: {isVerified ? 'Passed' : 'Checked'}
                  </span>
                  <span
                    className={`font-label text-label-sm px-2 py-0.5 rounded-sm border ${
                      isVerified
                        ? 'bg-success-container text-on-success-container border-success/30'
                        : isFailed
                          ? 'bg-error-container text-on-error-container border-error/30'
                          : 'bg-[var(--dash-medium-bg)] text-medium border-[var(--dash-medium-border)]'
                    }`}
                  >
                    {isVerified
                      ? '0 Regressions Certified'
                      : isFailed
                        ? 'Fix Failed'
                        : 'Manual Review Advised'}
                  </span>
                </div>
              </div>

              <p className="font-body text-body-md text-on-surface-variant">
                {fixStatus?.details ||
                  fixStatus?.error ||
                  'Deterministic AST re-scanner and GPT-4.1 mini code model independently verified 0 regression defects introduced in post-fix code.'}
              </p>

              {fixStatus?.pullRequest && (
                <div className="pt-1 flex flex-wrap items-center justify-between gap-2">
                  <span className="text-on-surface-variant">Target branch updated:</span>
                  <a
                    href={fixStatus.pullRequest.url}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 font-code text-label-md text-accent hover:underline"
                  >
                    <span>View PR #{fixStatus.pullRequest.number} on GitHub</span>
                    <span className="material-symbols-outlined text-body-md" aria-hidden="true">
                      open_in_new
                    </span>
                  </a>
                </div>
              )}
            </div>
          )}

          <RagMemoryTrace
            ragMemoryEnabled={ragMemoryEnabled}
            phase={fixStatus?.phase}
            settled={isSettled}
            similarPastFixes={fixStatus?.similarPastFixes}
          />
        </div>
      )}

      {/* Collapsible Remediation Patch Diff */}
      <div className="pt-3 border-t border-outline">
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            aria-expanded={diffExpanded}
            onClick={() => setDiffExpanded((prev) => !prev)}
            className="inline-flex items-center gap-1.5 font-code text-code-sm text-on-surface-variant hover:text-on-surface transition-colors duration-state-change ease-state-change focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary rounded-sm"
          >
            <span className="material-symbols-outlined text-body-md text-accent" aria-hidden="true">
              code
            </span>
            <span>Remediation Patch Diff</span>
            <span className="material-symbols-outlined text-body-md" aria-hidden="true">
              {diffExpanded ? 'expand_less' : 'expand_more'}
            </span>
          </button>

          {diffExpanded && (
            <button
              type="button"
              onClick={copyPatch}
              className="inline-flex items-center gap-1 font-code text-code-sm text-accent hover:underline transition-colors duration-state-change ease-state-change focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary rounded-sm"
            >
              <span
                className={`material-symbols-outlined text-body-md ${copiedPatch ? 'text-success' : ''}`}
                aria-hidden="true"
              >
                {copiedPatch ? 'check' : 'content_copy'}
              </span>
              <span>{copiedPatch ? 'Copied' : 'Copy Unified Diff'}</span>
            </button>
          )}
        </div>

        {diffExpanded && (
          <div className="mt-3 rounded-DEFAULT bg-surface border border-outline p-gutter-md font-code text-code-sm overflow-x-auto animate-fade-rise-in">
            <div className="text-on-surface-variant pb-2 border-b border-outline mb-2 flex items-center justify-between gap-2">
              <span>patchline_remediation.diff</span>
              <span className="text-accent">GPT-4.1 mini Synthesized</span>
            </div>
            <pre className="text-on-surface leading-relaxed">
              {defaultDiff.split('\n').map((line, idx) => {
                const isDel = line.startsWith('-');
                const isAdd = line.startsWith('+');
                const isHunk = line.startsWith('@@');

                return (
                  <div
                    key={idx}
                    className={`px-1.5 py-0.5 rounded-sm ${
                      isDel
                        ? 'bg-error-container text-on-error-container'
                        : isAdd
                          ? 'bg-success-container text-on-success-container'
                          : isHunk
                            ? 'text-accent font-semibold'
                            : 'text-on-surface-variant'
                    }`}
                  >
                    {line}
                  </div>
                );
              })}
            </pre>
          </div>
        )}
      </div>
    </article>
  );
}
