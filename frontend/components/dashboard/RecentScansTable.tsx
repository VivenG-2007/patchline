'use client';

import React, { useState, useMemo } from 'react';
import Link from 'next/link';

export interface RepoHealthItem {
  repo: string;
  branch: string;
  riskLevel: string;
  findings: number;
  lastScan: string;
  status: string;
  scanId?: string;
  fixBranch?: string;
}

interface RecentScansTableProps {
  items: RepoHealthItem[];
  pageSize?: number;
}

type SortField = 'repo' | 'riskLevel' | 'findings' | 'lastScan';
type SortDir = 'asc' | 'desc';

function SortIcon({
  field,
  sortField,
  sortDir,
}: {
  field: SortField;
  sortField: SortField;
  sortDir: SortDir;
}) {
  const icon =
    sortField !== field ? 'swap_vert' : sortDir === 'desc' ? 'arrow_downward' : 'arrow_upward';
  const colorClass = sortField === field ? 'text-primary' : 'text-on-surface-variant';
  return (
    <span className={`material-symbols-outlined text-body-md ${colorClass}`} aria-hidden="true">
      {icon}
    </span>
  );
}

function SeverityBadge({ level }: { level: string }) {
  const normalized = level.toLowerCase();
  if (normalized === 'critical') {
    return (
      <span className="inline-flex items-center gap-1.5 px-gutter-sm py-0.5 rounded-full bg-error-container border border-error/30">
        <span
          className="w-1.5 h-1.5 rounded-full shrink-0"
          style={{ backgroundColor: 'var(--dash-crit-dot)' }}
          aria-hidden="true"
        />
        <span className="font-label text-label-sm" style={{ color: 'var(--dash-crit-text)' }}>
          {level}
        </span>
      </span>
    );
  }
  if (normalized === 'high') {
    return (
      <span
        className="inline-flex items-center gap-1.5 px-gutter-sm py-0.5 rounded-full border"
        style={{ backgroundColor: 'var(--dash-high-bg)', borderColor: 'var(--dash-high-border)' }}
      >
        <span
          className="w-1.5 h-1.5 rounded-full shrink-0"
          style={{ backgroundColor: 'var(--dash-high-dot)' }}
          aria-hidden="true"
        />
        <span className="font-label text-label-sm" style={{ color: 'var(--dash-high-text)' }}>
          {level}
        </span>
      </span>
    );
  }
  if (normalized === 'medium') {
    return (
      <span
        className="inline-flex items-center gap-1.5 px-gutter-sm py-0.5 rounded-full border"
        style={{ backgroundColor: 'var(--dash-medium-bg)', borderColor: 'var(--dash-medium-border)' }}
      >
        <span
          className="w-1.5 h-1.5 rounded-full shrink-0"
          style={{ backgroundColor: 'var(--dash-med-dot)' }}
          aria-hidden="true"
        />
        <span className="font-label text-label-sm" style={{ color: 'var(--dash-med-text)' }}>
          {level}
        </span>
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 px-gutter-sm py-0.5 rounded-full bg-surface-container-high border border-outline text-on-surface-variant">
      <span className="w-1.5 h-1.5 rounded-full bg-accent shrink-0" aria-hidden="true" />
      <span className="font-label text-label-sm">{level}</span>
    </span>
  );
}

function StatusPill({ status }: { status: string }) {
  const s = status.trim().toLowerCase();

  // In-progress statuses
  if (
    s.includes('running') ||
    s.includes('scanning') ||
    s.includes('in progress') ||
    s.includes('progress')
  ) {
    return (
      <span
        className="inline-flex items-center gap-1.5 px-gutter-sm py-0.5 rounded-full border whitespace-nowrap"
        style={{
          backgroundColor: 'var(--dash-status-progress-bg)',
          borderColor: 'var(--dash-status-progress-border)',
          color: 'var(--dash-status-progress-text)',
        }}
      >
        <span
          className="w-1.5 h-1.5 rounded-full shrink-0 pulse-dot"
          style={{ backgroundColor: 'var(--dash-status-progress-dot)' }}
          aria-hidden="true"
        />
        <span className="font-label text-label-sm">{status}</span>
      </span>
    );
  }

  // Waiting / Warning statuses
  if (
    s.includes('review') ||
    s.includes('waiting') ||
    s.includes('awaiting') ||
    s.includes('warning') ||
    s.includes('approval')
  ) {
    return (
      <span
        className="inline-flex items-center gap-1.5 px-gutter-sm py-0.5 rounded-full border whitespace-nowrap"
        style={{
          backgroundColor: 'var(--dash-medium-bg)',
          borderColor: 'var(--dash-medium-border)',
          color: 'var(--dash-med-text)',
        }}
      >
        <span
          className="w-1.5 h-1.5 rounded-full shrink-0"
          style={{ backgroundColor: 'var(--dash-med-dot)' }}
          aria-hidden="true"
        />
        <span className="font-label text-label-sm">{status}</span>
      </span>
    );
  }

  // Action Required / Failed statuses
  if (s.includes('action') || s.includes('fail') || s.includes('error')) {
    return (
      <span className="inline-flex items-center gap-1.5 px-gutter-sm py-0.5 rounded-full bg-error-container border border-error/30 whitespace-nowrap">
        <span
          className="w-1.5 h-1.5 rounded-full shrink-0"
          style={{ backgroundColor: 'var(--dash-crit-dot)' }}
          aria-hidden="true"
        />
        <span className="font-label text-label-sm" style={{ color: 'var(--dash-crit-text)' }}>
          {status}
        </span>
      </span>
    );
  }

  // Verified / Healthy / Clean statuses
  if (s.includes('healthy') || s.includes('clean') || s.includes('verified')) {
    return (
      <span className="inline-flex items-center gap-1.5 px-gutter-sm py-0.5 rounded-full bg-success-container border border-success/30 whitespace-nowrap">
        <span
          className="w-1.5 h-1.5 rounded-full shrink-0"
          style={{ backgroundColor: 'var(--dash-ok-dot)' }}
          aria-hidden="true"
        />
        <span className="font-label text-label-sm" style={{ color: 'var(--dash-ok-text)' }}>
          {status}
        </span>
      </span>
    );
  }

  return (
    <span className="inline-flex items-center gap-1.5 px-gutter-sm py-0.5 rounded-full bg-surface-container-high border border-outline text-on-surface-variant whitespace-nowrap">
      <span className="w-1.5 h-1.5 rounded-full bg-on-surface-variant shrink-0" aria-hidden="true" />
      <span className="font-label text-label-sm">{status}</span>
    </span>
  );
}

function formatTime(iso: string) {
  if (!iso) return 'Recent';
  try {
    const d = new Date(iso);
    if (isNaN(d.getTime())) return iso;
    return d.toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return iso;
  }
}

export default function RecentScansTable({ items, pageSize = 5 }: RecentScansTableProps) {
  const [currentPage, setCurrentPage] = useState(1);
  const [sortField, setSortField] = useState<SortField>('lastScan');
  const [sortDir, setSortDir] = useState<SortDir>('desc');

  const handleHeaderClick = (field: SortField) => {
    if (sortField === field) {
      setSortDir((d) => (d === 'desc' ? 'asc' : 'desc'));
    } else {
      setSortField(field);
      setSortDir('desc');
    }
  };

  const sortedItems = useMemo(() => {
    const list = [...items];
    const getTime = (iso?: string | null) => {
      if (!iso) return 0;
      const t = new Date(iso).getTime();
      return isNaN(t) ? 0 : t;
    };

    list.sort((a, b) => {
      let res = 0;
      if (sortField === 'lastScan') {
        res = getTime(a.lastScan) - getTime(b.lastScan);
      } else if (sortField === 'repo') {
        res = a.repo.localeCompare(b.repo);
      } else if (sortField === 'findings') {
        res = a.findings - b.findings;
      } else if (sortField === 'riskLevel') {
        const rank: Record<string, number> = { Critical: 4, High: 3, Medium: 2, Low: 1 };
        res = (rank[a.riskLevel] || 0) - (rank[b.riskLevel] || 0);
      }
      return sortDir === 'desc' ? -res : res;
    });
    return list;
  }, [items, sortField, sortDir]);

  const totalPages = Math.max(1, Math.ceil(sortedItems.length / pageSize));
  const safePage = Math.min(currentPage, totalPages);

  const pagedItems = useMemo(() => {
    const start = (safePage - 1) * pageSize;
    return sortedItems.slice(start, start + pageSize);
  }, [sortedItems, safePage, pageSize]);

  const getAriaSort = (field: SortField): 'ascending' | 'descending' | 'none' => {
    if (sortField !== field) return 'none';
    return sortDir === 'asc' ? 'ascending' : 'descending';
  };

  return (
    <article className="bg-surface-container border border-outline rounded-lg p-gutter-lg flex flex-col gap-gutter-md">
      {/* Header */}
      <div className="flex items-start justify-between gap-gutter-sm">
        <div className="flex flex-col gap-1">
          <h2 className="font-title text-title-md text-on-surface">Recent Vulnerabilities</h2>
          <p className="font-body text-body-md text-on-surface-variant">
            Monitored repositories &amp; pipeline status
          </p>
        </div>
        <span className="font-code text-code-sm text-on-surface-variant tabular-nums">
          {safePage} / {totalPages}
        </span>
      </div>

      <div className="overflow-x-auto border border-outline rounded-md">
        <table className="w-full min-w-[760px] text-left border-collapse">
          <thead>
            <tr className="bg-surface-container-high border-b border-outline">
              <th scope="col" aria-sort={getAriaSort('repo')} className="px-gutter-md py-gutter-sm">
                <button
                  type="button"
                  onClick={() => handleHeaderClick('repo')}
                  className="inline-flex items-center gap-1 font-label text-label-sm uppercase text-on-surface-variant hover:text-on-surface transition-colors duration-state-change ease-state-change focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary rounded-sm"
                >
                  <span>REPOSITORY</span>
                  <SortIcon field="repo" sortField={sortField} sortDir={sortDir} />
                </button>
              </th>
              <th scope="col" className="px-gutter-md py-gutter-sm">
                <span className="font-label text-label-sm uppercase text-on-surface-variant">BRANCH</span>
              </th>
              <th scope="col" aria-sort={getAriaSort('riskLevel')} className="px-gutter-md py-gutter-sm">
                <button
                  type="button"
                  onClick={() => handleHeaderClick('riskLevel')}
                  className="inline-flex items-center gap-1 font-label text-label-sm uppercase text-on-surface-variant hover:text-on-surface transition-colors duration-state-change ease-state-change focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary rounded-sm"
                >
                  <span>SEVERITY</span>
                  <SortIcon field="riskLevel" sortField={sortField} sortDir={sortDir} />
                </button>
              </th>
              <th scope="col" aria-sort={getAriaSort('findings')} className="px-gutter-md py-gutter-sm">
                <button
                  type="button"
                  onClick={() => handleHeaderClick('findings')}
                  className="inline-flex items-center gap-1 font-label text-label-sm uppercase text-on-surface-variant hover:text-on-surface transition-colors duration-state-change ease-state-change focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary rounded-sm"
                >
                  <span>FINDINGS</span>
                  <SortIcon field="findings" sortField={sortField} sortDir={sortDir} />
                </button>
              </th>
              <th scope="col" aria-sort={getAriaSort('lastScan')} className="px-gutter-md py-gutter-sm">
                <button
                  type="button"
                  onClick={() => handleHeaderClick('lastScan')}
                  className="inline-flex items-center gap-1 font-label text-label-sm uppercase text-on-surface-variant hover:text-on-surface transition-colors duration-state-change ease-state-change focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary rounded-sm"
                >
                  <span>LAST SCANNED</span>
                  <SortIcon field="lastScan" sortField={sortField} sortDir={sortDir} />
                </button>
              </th>
              <th scope="col" className="px-gutter-md py-gutter-sm">
                <span className="font-label text-label-sm uppercase text-on-surface-variant">STATUS</span>
              </th>
              <th scope="col" className="px-gutter-md py-gutter-sm text-right">
                <span className="font-label text-label-sm uppercase text-on-surface-variant">ACTIONS</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {pagedItems.length === 0 ? (
              <tr>
                <td colSpan={7} className="px-gutter-md py-8 text-center font-body text-body-md text-on-surface-variant">
                  No repositories match your active filter criteria.
                </td>
              </tr>
            ) : (
              pagedItems.map((r) => {
                const [owner, name] = r.repo.includes('/') ? r.repo.split('/') : ['', r.repo];

                return (
                  <tr
                    key={r.repo}
                    className="border-b border-outline-variant last:border-b-0 hover:bg-surface-container-high/50 transition-colors duration-state-change ease-state-change"
                  >
                    {/* Repo */}
                    <td className="px-gutter-md py-gutter-md">
                      <div className="flex items-center gap-gutter-xs min-w-0">
                        <span
                          className="material-symbols-outlined text-body-md text-on-surface-variant shrink-0"
                          aria-hidden="true"
                        >
                          folder
                        </span>
                        <span
                          className="font-code text-code-sm text-on-surface truncate max-w-[240px]"
                          title={r.repo}
                        >
                          {owner && <span className="text-on-surface-variant">{owner}/</span>}
                          {name}
                        </span>
                      </div>
                    </td>

                    {/* Branch */}
                    <td className="px-gutter-md py-gutter-md">
                      <span className="font-code text-code-sm text-on-surface-variant bg-surface-container-high border border-outline px-gutter-sm py-0.5 rounded-sm">
                        {r.branch}
                      </span>
                    </td>

                    {/* Severity */}
                    <td className="px-gutter-md py-gutter-md">
                      <SeverityBadge level={r.riskLevel} />
                    </td>

                    {/* Findings */}
                    <td className="px-gutter-md py-gutter-md">
                      {r.findings > 0 ? (
                        <span className="font-label text-label-lg text-on-surface tabular-nums">
                          {r.findings}
                        </span>
                      ) : (
                        <span
                          className="inline-flex items-center gap-1 font-label text-label-sm"
                          style={{ color: 'var(--dash-ok-text)' }}
                        >
                          <span className="material-symbols-outlined text-body-md" aria-hidden="true">
                            check_circle
                          </span>
                          Clean
                        </span>
                      )}
                    </td>

                    {/* Last scanned */}
                    <td className="px-gutter-md py-gutter-md">
                      <span className="font-body text-body-md text-on-surface-variant tabular-nums whitespace-nowrap">
                        {formatTime(r.lastScan)}
                      </span>
                    </td>

                    {/* Status */}
                    <td className="px-gutter-md py-gutter-md">
                      <StatusPill status={r.status} />
                    </td>

                    {/* Actions */}
                    <td className="px-gutter-md py-gutter-md text-right">
                      <Link
                        href={`/scanner?repo=${encodeURIComponent(r.repo)}&branch=${encodeURIComponent(r.branch)}`}
                        className="inline-flex items-center px-gutter-sm py-1 rounded-sm bg-surface-container-high border border-outline hover:border-accent text-on-surface font-label text-label-sm transition-colors duration-state-change ease-state-change focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                      >
                        View
                      </Link>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-between pt-gutter-sm border-t border-outline-variant">
          <button
            type="button"
            onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
            disabled={safePage === 1}
            className="inline-flex items-center gap-1 px-gutter-sm py-1 rounded-sm bg-surface-container-high border border-outline hover:border-accent text-on-surface font-label text-label-sm disabled:opacity-40 disabled:pointer-events-none transition-colors duration-state-change ease-state-change focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          >
            <span className="material-symbols-outlined text-body-md" aria-hidden="true">
              chevron_left
            </span>
            Prev
          </button>
          <span className="font-code text-code-sm text-on-surface-variant tabular-nums">
            {safePage} / {totalPages}
          </span>
          <button
            type="button"
            onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
            disabled={safePage === totalPages}
            className="inline-flex items-center gap-1 px-gutter-sm py-1 rounded-sm bg-surface-container-high border border-outline hover:border-accent text-on-surface font-label text-label-sm disabled:opacity-40 disabled:pointer-events-none transition-colors duration-state-change ease-state-change focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          >
            Next
            <span className="material-symbols-outlined text-body-md" aria-hidden="true">
              chevron_right
            </span>
          </button>
        </div>
      )}
    </article>
  );
}
