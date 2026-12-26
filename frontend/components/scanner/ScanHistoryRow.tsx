'use client';

import React, { useState } from 'react';
import VulnerabilityTimeline from '@/components/scanner/VulnerabilityTimeline';

export interface HistoryFinding {
  id: string;
  title: string;
  severity: 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW';
  file: string;
  line: number;
  description: string;
  source?: 'deterministic' | 'ai';
}

export interface ScanRecord {
  scanId: string;
  repo: string;
  branch: string;
  scannedAt: string;
  findingsCount: number;
  status: string;
  blobUri?: string;
  fixBranch?: string;
  fixedAt?: string;
  findings?: HistoryFinding[];
}

interface ScanHistoryRowProps {
  record: ScanRecord;
}

function getStatusPillClasses(status: string): { pill: string; dot: string } {
  const s = (status || '').toUpperCase();
  if (s === 'FIX_VERIFIED') {
    return { pill: 'pill-verified', dot: 'bg-success' };
  }
  if (s === 'COMPLETED_WAITING_APPROVAL' || s === 'FIX_NEEDS_REVIEW') {
    return { pill: 'pill-waiting', dot: 'dot-waiting' };
  }
  if (s === 'QUEUED' || s === 'PROCESSING' || s === 'FIX_QUEUED' || s === 'FIX_PROCESSING') {
    return {
      pill: 'bg-primary/15 border-primary/50 text-soft-accent',
      dot: 'bg-accent',
    };
  }
  if (s === 'SCAN_FAILED' || s === 'FIX_FAILED') {
    return {
      pill: 'bg-error-container border-error/35 text-on-error-container',
      dot: 'bg-error',
    };
  }
  return {
    pill: 'bg-surface-container-high border-outline text-on-surface-variant',
    dot: 'bg-on-surface-variant',
  };
}

const SEVERITY_PILL: Record<HistoryFinding['severity'], string> = {
  CRITICAL: 'bg-error-container border-error/40 text-on-error-container',
  HIGH: 'bg-[var(--dash-high-bg)] border-[var(--dash-high-border)] text-high',
  MEDIUM: 'bg-[var(--dash-medium-bg)] border-[var(--dash-medium-border)] text-medium',
  LOW: 'bg-surface-container-high border-outline text-on-surface-variant',
};

function ScanHistoryRowInner({ record }: ScanHistoryRowProps) {
  const [isOpen, setIsOpen] = useState(false);

  const panelId = `scan-details-${record.scanId}`;
  const statusStyle = getStatusPillClasses(record.status);
  const statusLabel = (record.status || 'unknown').replaceAll('_', ' ').toLowerCase();
  const issueLabel = `${record.findingsCount} issue${record.findingsCount === 1 ? '' : 's'}`;

  return (
    <li>
      <article className="bg-surface-container border border-outline hover:border-primary/50 rounded-lg px-5 py-4 transition-colors duration-150">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-gutter-md">
          {/* Left: up to 3 lines */}
          <div className="flex flex-col gap-1.5 min-w-0 flex-1">
            {/* Line 1: repo, branch, status pill */}
            <div className="flex flex-wrap items-center gap-gutter-sm min-w-0">
              <span
                className="font-body text-title-md font-semibold text-on-surface truncate max-w-full"
                title={record.repo}
              >
                {record.repo}
              </span>
              <span className="font-code text-code-sm text-muted-disabled shrink-0">
                ({record.branch})
              </span>
              <span
                className={`inline-flex items-center gap-1.5 font-code text-code-sm border rounded-full px-2.5 py-0.5 shrink-0 ${statusStyle.pill}`}
              >
                <span
                  className={`w-1.5 h-1.5 rounded-full shrink-0 ${statusStyle.dot}`}
                  aria-hidden="true"
                />
                {statusLabel}
              </span>
            </div>

            {/* Line 2: timestamp, issue count, scan ID */}
            <div className="flex flex-wrap items-center gap-x-gutter-md gap-y-1">
              <span className="font-code text-code-sm text-on-surface-variant tabular-nums">
                {new Date(record.scannedAt).toLocaleString()}
              </span>
              <span
                className={`font-code text-code-sm font-semibold tabular-nums ${
                  record.findingsCount > 0 ? 'text-error' : 'text-success'
                }`}
              >
                {issueLabel}
              </span>
              <span className="basis-full sm:basis-auto font-code text-code-sm text-muted-disabled break-all">
                {record.scanId}
              </span>
            </div>

            {/* Line 3: fix branch (only when present) */}
            {record.fixBranch && (
              <div className="flex flex-wrap items-center gap-gutter-xs">
                <span
                  className="material-symbols-outlined text-body-md text-success shrink-0"
                  aria-hidden="true"
                >
                  call_split
                </span>
                <span className="font-code text-code-sm text-success break-all">
                  {record.fixBranch}
                </span>
                {record.fixedAt && (
                  <span className="font-code text-code-sm text-muted-disabled tabular-nums">
                    ({new Date(record.fixedAt).toLocaleTimeString()})
                  </span>
                )}
              </div>
            )}
          </div>

          {/* Right Controls: Report link + Chevron toggle */}
          <div className="flex items-center gap-gutter-sm shrink-0">
            {record.blobUri && (
              <a
                href={record.blobUri}
                target="_blank"
                rel="noreferrer"
                aria-label={`Report for ${record.scanId}`}
                title="Download raw report from Azure Blob"
                className="inline-flex items-center gap-gutter-xs px-3.5 py-1.5 rounded-full bg-surface-container-high border border-outline hover:border-primary/50 text-on-surface transition-colors duration-state-change ease-state-change focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              >
                <span
                  className="material-symbols-outlined text-body-md text-on-surface-variant"
                  aria-hidden="true"
                >
                  inventory_2
                </span>
                <span className="font-body text-label-md">Report</span>
              </a>
            )}

            <button
              type="button"
              aria-label={`Toggle details for ${record.scanId}`}
              aria-expanded={isOpen}
              aria-controls={panelId}
              onClick={() => setIsOpen((prev) => !prev)}
              className="w-8 h-8 rounded-full text-on-surface-variant hover:text-on-surface hover:bg-surface-container-high flex items-center justify-center transition-colors duration-state-change ease-state-change focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            >
              <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                {isOpen ? 'expand_less' : 'expand_more'}
              </span>
            </button>
          </div>
        </div>

        {/* Expanded Real Findings & Embedded Timelines */}
        {isOpen && (
          <div
            id={panelId}
            className="mt-4 pt-4 border-t border-outline flex flex-col gap-gutter-md animate-fade-rise-in"
          >
            {!record.findings || record.findings.length === 0 ? (
              <p className="font-code text-code-sm text-success">
                No vulnerabilities discovered in this scan cycle.
              </p>
            ) : (
              <div className="flex flex-col gap-gutter-md">
                <div className="font-label text-label-sm uppercase tracking-wider text-on-surface-variant">
                  Discovered Flaws ({record.findings.length})
                </div>

                {record.findings.map((f) => (
                  <div
                    key={f.id}
                    className="p-gutter-md rounded-md border border-outline bg-surface-container-high flex flex-col gap-gutter-sm"
                  >
                    <div className="flex flex-wrap items-center gap-gutter-sm">
                      <span
                        className={`font-label text-label-sm border rounded-sm px-gutter-sm py-0.5 ${
                          SEVERITY_PILL[f.severity] || SEVERITY_PILL.LOW
                        }`}
                      >
                        {f.severity}
                      </span>
                      <span className="font-body text-label-lg text-on-surface break-words">
                        {f.title}
                      </span>
                      <span className="font-code text-code-sm text-muted-disabled">{f.id}</span>
                    </div>

                    <p className="font-body text-body-md text-on-surface-variant leading-relaxed">
                      {f.description}
                    </p>

                    <p className="font-code text-code-sm text-on-surface-variant break-all">
                      <span className="text-on-surface">{f.file}</span>
                      <span className="text-accent">:{f.line}</span>
                    </p>

                    <div className="pt-gutter-xs">
                      <VulnerabilityTimeline
                        finding={f}
                        repo={record.repo}
                        fixBranch={record.fixBranch || `fix/patchline-${f.id.toLowerCase()}`}
                        detectedAt={record.scannedAt}
                        fixedAt={record.fixedAt}
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </article>
    </li>
  );
}

const ScanHistoryRow = React.memo(ScanHistoryRowInner);
export default ScanHistoryRow;
