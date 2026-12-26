'use client';

import React from 'react';

interface RepoRisk {
  name: string;
  critical: number;
  high: number;
  medium: number;
  low: number;
  total: number;
}

const MAX_SQUARES = 28;

function RiskBar({ repo }: { repo: RepoRisk }) {
  const squares: string[] = [];
  for (let i = 0; i < repo.critical; i++) squares.push('var(--dash-crit-dot)');
  for (let i = 0; i < repo.high; i++) squares.push('var(--dash-high-dot)');
  for (let i = 0; i < repo.medium; i++) squares.push('var(--dash-med-dot)');
  for (let i = 0; i < repo.low; i++) squares.push('var(--dash-ok-dot)');

  const totalFindings = squares.length;
  if (totalFindings === 0) {
    return (
      <span className="font-code text-code-sm" style={{ color: 'var(--dash-ok-text)' }}>
        No open findings
      </span>
    );
  }

  const visible = squares.slice(0, MAX_SQUARES);
  const overflow = totalFindings - visible.length;

  const ariaParts: string[] = [];
  if (repo.critical > 0) ariaParts.push(`${repo.critical} critical`);
  if (repo.high > 0) ariaParts.push(`${repo.high} high`);
  if (repo.medium > 0) ariaParts.push(`${repo.medium} medium`);
  if (repo.low > 0) ariaParts.push(`${repo.low} low`);

  return (
    <div
      className="flex flex-wrap items-center gap-1"
      aria-label={`${repo.name}: ${ariaParts.join(', ')}`}
    >
      {visible.map((color, i) => (
        <span
          key={i}
          className="w-2.5 h-2.5 rounded-sm shrink-0"
          style={{ backgroundColor: color }}
          aria-hidden="true"
        />
      ))}
      {overflow > 0 && (
        <span className="font-code text-code-sm text-on-surface-variant tabular-nums ml-1">
          +{overflow}
        </span>
      )}
    </div>
  );
}

interface RepoAtRiskProps {
  repos?: RepoRisk[];
}

export default function RepoAtRisk({ repos = [] }: RepoAtRiskProps) {
  return (
    <article className="bg-surface-container border border-outline rounded-lg p-gutter-lg flex flex-col justify-between gap-gutter-md h-full">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-gutter-sm">
        <div className="flex flex-col gap-1">
          <h2 className="font-title text-title-md text-on-surface">Repositories at Risk</h2>
          <p className="font-body text-body-md text-on-surface-variant">Severity distribution by repository</p>
        </div>

        {/* Legend */}
        <div className="flex items-center gap-gutter-sm">
          <span className="inline-flex items-center gap-1">
            <span
              className="w-2 h-2 rounded-full shrink-0"
              style={{ backgroundColor: 'var(--dash-crit-dot)' }}
              aria-hidden="true"
            />
            <span className="font-label text-label-sm text-on-surface-variant">Crit</span>
          </span>
          <span className="inline-flex items-center gap-1">
            <span
              className="w-2 h-2 rounded-full shrink-0"
              style={{ backgroundColor: 'var(--dash-high-dot)' }}
              aria-hidden="true"
            />
            <span className="font-label text-label-sm text-on-surface-variant">High</span>
          </span>
          <span className="inline-flex items-center gap-1">
            <span
              className="w-2 h-2 rounded-full shrink-0"
              style={{ backgroundColor: 'var(--dash-med-dot)' }}
              aria-hidden="true"
            />
            <span className="font-label text-label-sm text-on-surface-variant">Med</span>
          </span>
        </div>
      </div>

      {/* Repo list */}
      {repos.length === 0 ? (
        <div className="flex-1 min-h-[140px] flex flex-col items-center justify-center text-center gap-gutter-xs p-4">
          <div className="w-10 h-10 rounded-lg bg-success-container border border-success/30 text-success flex items-center justify-center mb-1">
            <span className="material-symbols-outlined text-title-md" aria-hidden="true">
              verified_user
            </span>
          </div>
          <div className="font-body text-label-lg text-on-surface">Zero At-Risk Repositories</div>
          <div className="font-body text-body-md text-on-surface-variant">
            No critical or high severity vulnerabilities found.
          </div>
        </div>
      ) : (
        <div className="flex flex-col gap-gutter-md flex-1 justify-end">
          {repos.map((repo) => (
            <div key={repo.name} className="flex flex-col gap-gutter-sm">
              <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
                <div className="flex items-center gap-gutter-xs min-w-0">
                  <span className="material-symbols-outlined text-body-md text-on-surface-variant shrink-0" aria-hidden="true">
                    folder
                  </span>
                  <span
                    className="font-code text-code-sm text-on-surface truncate max-w-[240px]"
                    title={repo.name}
                  >
                    {repo.name}
                  </span>
                </div>
                <div className="flex items-center gap-gutter-sm shrink-0 tabular-nums">
                  {repo.critical > 0 && (
                    <span className="font-code text-code-sm" style={{ color: 'var(--dash-crit-text)' }}>
                      Crit: {repo.critical}
                    </span>
                  )}
                  <span className="font-code text-code-sm" style={{ color: 'var(--dash-high-text)' }}>
                    High: {repo.high}
                  </span>
                  {repo.medium > 0 && (
                    <span className="font-code text-code-sm" style={{ color: 'var(--dash-med-text)' }}>
                      Med: {repo.medium}
                    </span>
                  )}
                </div>
              </div>
              <RiskBar repo={repo} />
            </div>
          ))}
        </div>
      )}
    </article>
  );
}
