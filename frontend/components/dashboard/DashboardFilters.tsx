'use client';

import React from 'react';

export interface FilterState {
  searchQuery: string;
  status: string;
  severity: string;
  sortBy: 'recent' | 'oldest' | 'risk_desc' | 'findings_desc';
}

interface DashboardFiltersProps {
  filters: FilterState;
  onFilterChange: (filters: FilterState) => void;
  onReset: () => void;
  totalCount: number;
  filteredCount: number;
}

const selectClasses =
  'appearance-none bg-surface-container-high border border-outline hover:border-accent rounded-DEFAULT px-gutter-md py-gutter-sm pr-9 font-label text-label-md text-on-surface cursor-pointer transition-colors duration-state-change ease-state-change focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary';

export default function DashboardFilters({
  filters,
  onFilterChange,
  onReset,
  totalCount,
  filteredCount,
}: DashboardFiltersProps) {
  const isFiltered =
    filters.searchQuery !== '' ||
    filters.status !== 'ALL' ||
    filters.severity !== 'ALL' ||
    filters.sortBy !== 'recent';

  return (
    <article className="bg-surface-container border border-outline rounded-lg p-gutter-md flex flex-col gap-gutter-sm">
      <div className="flex flex-col lg:flex-row items-stretch lg:items-center gap-gutter-sm">
        {/* Search */}
        <div className="flex-1 flex items-center gap-gutter-sm bg-surface border border-outline rounded-DEFAULT px-gutter-md py-gutter-sm focus-within:border-primary transition-colors duration-state-change ease-state-change">
          <span className="material-symbols-outlined text-body-md text-on-surface-variant shrink-0" aria-hidden="true">
            search
          </span>
          <input
            type="search"
            value={filters.searchQuery}
            onChange={(e) => onFilterChange({ ...filters, searchQuery: e.target.value })}
            aria-label="Search repository, branch, or vulnerability"
            placeholder="Search repository, branch, or vulnerability..."
            className="w-full bg-transparent border-0 p-0 text-body-md font-body text-on-surface placeholder:text-on-surface-variant focus:outline-none focus:ring-0"
          />
        </div>

        {/* Dropdowns */}
        <div className="flex flex-wrap items-center gap-gutter-sm">
          {/* Status */}
          <div className="relative">
            <select
              aria-label="Filter by status"
              value={filters.status}
              onChange={(e) => onFilterChange({ ...filters, status: e.target.value })}
              className={selectClasses}
            >
              <option value="ALL">All Statuses</option>
              <option value="Healthy">Healthy</option>
              <option value="Action Required">Action Required</option>
              <option value="Review Fixes">Review Fixes</option>
              <option value="Warning">Warning</option>
            </select>
            <span
              className="material-symbols-outlined text-body-md text-on-surface-variant absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            >
              filter_alt
            </span>
          </div>

          {/* Severity */}
          <div className="relative">
            <select
              aria-label="Filter by severity"
              value={filters.severity}
              onChange={(e) => onFilterChange({ ...filters, severity: e.target.value })}
              className={selectClasses}
            >
              <option value="ALL">All Severities</option>
              <option value="CRITICAL">Critical</option>
              <option value="HIGH">High</option>
              <option value="MEDIUM">Medium</option>
              <option value="LOW">Low</option>
            </select>
            <span
              className="material-symbols-outlined text-body-md text-on-surface-variant absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            >
              filter_alt
            </span>
          </div>

          {/* Sort */}
          <div className="relative">
            <select
              aria-label="Sort repositories"
              value={filters.sortBy}
              onChange={(e) =>
                onFilterChange({ ...filters, sortBy: e.target.value as FilterState['sortBy'] })
              }
              className={selectClasses}
            >
              <option value="recent">Newest First (Date ↓)</option>
              <option value="oldest">Oldest First (Date ↑)</option>
              <option value="risk_desc">Risk: High → Low</option>
              <option value="findings_desc">Findings Count</option>
            </select>
            <span
              className="material-symbols-outlined text-body-md text-on-surface-variant absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            >
              swap_vert
            </span>
          </div>

          {/* Reset */}
          {isFiltered && (
            <button
              type="button"
              onClick={onReset}
              title="Reset all filters"
              className="inline-flex items-center gap-1.5 px-gutter-sm py-gutter-sm rounded-DEFAULT bg-error-container border border-error/30 text-error hover:border-error font-label text-label-md transition-colors duration-state-change ease-state-change focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            >
              <span className="material-symbols-outlined text-body-md" aria-hidden="true">
                restart_alt
              </span>
              Reset
            </button>
          )}
        </div>
      </div>

      {/* Count */}
      <div className="flex flex-wrap items-center justify-between gap-2 font-code text-code-sm text-on-surface-variant tabular-nums">
        <p>
          Showing <strong className="text-on-surface">{filteredCount}</strong> of{' '}
          <strong className="text-on-surface">{totalCount}</strong> repositories
        </p>
        {isFiltered && <span className="text-accent">Active filters applied</span>}
      </div>
    </article>
  );
}
