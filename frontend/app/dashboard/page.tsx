'use client';

import { useEffect, useState, useCallback, useMemo } from 'react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { ScanSearch } from 'lucide-react';
import ProtectedShell from '@/components/ProtectedShell';
import EmptyState from '@/components/ui/EmptyState';
import DashboardSkeleton from '@/components/DashboardSkeleton';
import ErrorBanner from '@/components/ErrorBanner';
// Critical above-the-fold components — static import (fast first paint)
import DashboardMetrics from '@/components/dashboard/DashboardMetrics';
import DashboardFilters, { FilterState } from '@/components/dashboard/DashboardFilters';
import RecentScansTable, { RepoHealthItem } from '@/components/dashboard/RecentScansTable';
import { mainApi } from '@/lib/api';

// Heavy chart components — lazy-loaded after first paint (recharts tree-shaking)
const SeverityDistributionChart = dynamic(
  () => import('@/components/dashboard/SeverityDistributionChart'),
  { ssr: false, loading: () => <div className="h-56 rounded-lg bg-surface-container border border-outline animate-pulse" /> }
);
const ScanTrendsChart = dynamic(
  () => import('@/components/dashboard/ScanTrendsChart'),
  { ssr: false, loading: () => <div className="h-56 rounded-lg bg-surface-container border border-outline animate-pulse" /> }
);
const VulnHeatmap = dynamic(
  () => import('@/components/dashboard/VulnHeatmap'),
  { ssr: false, loading: () => <div className="h-48 rounded-lg bg-surface-container border border-outline animate-pulse" /> }
);
const AIFixEngine = dynamic(
  () => import('@/components/dashboard/AIFixEngine'),
  { ssr: false, loading: () => <div className="h-40 rounded-lg bg-surface-container border border-outline animate-pulse" /> }
);
const RepoAtRisk = dynamic(
  () => import('@/components/dashboard/RepoAtRisk'),
  { ssr: false, loading: () => <div className="h-40 rounded-lg bg-surface-container border border-outline animate-pulse" /> }
);
const SecurityRadar = dynamic(
  () => import('@/components/dashboard/SecurityRadar'),
  { ssr: false, loading: () => <div className="h-48 rounded-lg bg-surface-container border border-outline animate-pulse" /> }
);

interface DashboardStats {
  kpis: {
    connectedRepos: { value: number; deltaLabel?: string | null };
    openFindings: { value: number };
    criticalIssues: { value: number };
    aiFixesApplied: { value: number; windowLabel?: string | null };
  };
  globalRiskScore: number;
  riskScoreSeries: { day: string; score: number; scans?: number; remediated?: number }[];
  activityFeed: { id: string; type: string; message: string; repo?: string; timestamp: string }[];
  repoHealth: RepoHealthItem[];
  severityBreakdown: { critical: number; high: number; medium: number; low?: number };
  aiFixEngine?: {
    fixesGenerated: number;
    fixesVerified: number;
    prsCreated: number;
    verificationRate: number;
    featherlessCount?: number;
    fallbackCount?: number;
    fallbackModel?: string;
  };
  vulnHeatmap?: { type: string; weeks: number[] }[];
  reposAtRisk?: { name: string; critical: number; high: number; medium: number; low: number; total: number }[];
  securityRadar?: { axis: string; value: number }[];
  isElasticActive?: boolean;
}

const DEFAULT_FILTERS: FilterState = {
  searchQuery: '',
  status: 'ALL',
  severity: 'ALL',
  sortBy: 'recent',
};

const ZERO_STATS: DashboardStats = {
  kpis: {
    connectedRepos: { value: 0, deltaLabel: null },
    openFindings: { value: 0 },
    criticalIssues: { value: 0 },
    aiFixesApplied: { value: 0, windowLabel: null },
  },
  globalRiskScore: 0,
  riskScoreSeries: [],
  activityFeed: [],
  repoHealth: [],
  severityBreakdown: { critical: 0, high: 0, medium: 0, low: 0 },
  aiFixEngine: { fixesGenerated: 0, fixesVerified: 0, prsCreated: 0, verificationRate: 0 },
  vulnHeatmap: [],
  reposAtRisk: [],
  securityRadar: [],
};

export default function DashboardPage() {
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [filters, setFilters] = useState<FilterState>(DEFAULT_FILTERS);

  const load = useCallback(async (isSilent = false) => {
    if (!isSilent) setLoading(true);
    else setRefreshing(true);
    setError(null);
    try {
      const { data } = await mainApi.get('/api/proxy/api/v1/dashboard/stats');
      setStats(data || ZERO_STATS);
    } catch (err: any) {
      setStats(ZERO_STATS);
      setError(
        err?.response?.data?.error?.message ??
          'Failed to load live telemetry from Elastic / MongoDB services.'
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    load();
    const interval = setInterval(() => load(true), 60000);
    return () => clearInterval(interval);
  }, [load]);

  // Client-side filtering & sorting by Date, Risk, or Findings
  const filteredRepos = useMemo(() => {
    if (!stats?.repoHealth) return [];
    let list = [...stats.repoHealth];

    if (filters.searchQuery.trim()) {
      const q = filters.searchQuery.toLowerCase();
      list = list.filter(
        (r) =>
          r.repo.toLowerCase().includes(q) ||
          r.branch.toLowerCase().includes(q) ||
          r.status.toLowerCase().includes(q)
      );
    }
    if (filters.status !== 'ALL') {
      list = list.filter((r) => r.status.toLowerCase() === filters.status.toLowerCase());
    }
    if (filters.severity !== 'ALL') {
      list = list.filter((r) => r.riskLevel.toUpperCase() === filters.severity.toUpperCase());
    }

    const getTime = (iso?: string | null) => {
      if (!iso) return 0;
      const t = new Date(iso).getTime();
      return isNaN(t) ? 0 : t;
    };

    if (filters.sortBy === 'risk_desc') {
      const rank: Record<string, number> = { Critical: 4, High: 3, Medium: 2, Low: 1 };
      list.sort((a, b) => (rank[b.riskLevel] || 0) - (rank[a.riskLevel] || 0));
    } else if (filters.sortBy === 'findings_desc') {
      list.sort((a, b) => b.findings - a.findings);
    } else if (filters.sortBy === 'oldest') {
      list.sort((a, b) => getTime(a.lastScan) - getTime(b.lastScan));
    } else {
      // recent / date_desc
      list.sort((a, b) => getTime(b.lastScan) - getTime(a.lastScan));
    }
    return list;
  }, [stats?.repoHealth, filters]);

  return (
    <ProtectedShell>
      <div className="flex flex-col gap-gutter-lg">
        {/* ── Section 1: Security Overview ── */}
        <section aria-labelledby="section-overview-title" className="flex flex-col gap-gutter-md">
          {/* Page Header */}
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-gutter-md">
            <div className="flex flex-col gap-gutter-xs">
              <div className="flex items-center gap-gutter-xs">
                <span className="w-1.5 h-1.5 rounded-full bg-accent pulse-dot shrink-0" aria-hidden="true" />
                <span className="font-label text-label-sm uppercase tracking-wider text-soft-accent">
                  SECURITY CONTROL CENTER{stats?.isElasticActive ? ' · ELASTIC ENGINE' : ''}
                </span>
              </div>
              <h1 id="section-overview-title" className="font-headline text-headline-lg text-on-surface">
                Security Overview
              </h1>
              <p className="font-body text-body-md text-on-surface-variant">
                Real-time multi-repo telemetry, deterministic SAST &amp; AI remediation
              </p>
            </div>

            <div className="flex items-center gap-gutter-sm shrink-0">
              <button
                type="button"
                onClick={() => load(true)}
                disabled={refreshing}
                title="Refresh dashboard"
                className="inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-sm rounded-DEFAULT bg-surface-container border border-outline text-on-surface hover:bg-surface-container-high hover:border-accent transition-colors duration-state-change ease-state-change disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              >
                <span
                  className={`material-symbols-outlined text-body-md text-on-surface-variant ${refreshing ? 'animate-spin' : ''}`}
                  aria-hidden="true"
                >
                  sync
                </span>
                <span className="font-body text-label-lg">{refreshing ? 'Syncing…' : 'Sync'}</span>
              </button>

              <Link
                href="/scanner"
                className="dash-btn-primary group inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-sm rounded-DEFAULT focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-surface"
              >
                <span
                  className="material-symbols-outlined text-body-md transition-transform group-hover:rotate-12"
                  aria-hidden="true"
                >
                  auto_awesome
                </span>
                <span className="font-body text-label-lg">Launch Security Scan</span>
              </Link>
            </div>
          </div>

          {error && (
            <ErrorBanner message={error} category="GATEWAY" onRetry={() => load()} />
          )}

          {loading ? (
            <DashboardSkeleton />
          ) : !stats ? (
            <EmptyState
              icon={ScanSearch}
              title="No telemetry available"
              description="Connect your GitHub organization or run a live scan to initialize your security telemetry."
              action={
                <Link
                  href="/scanner"
                  className="text-body-md font-label text-accent hover:underline mt-2 inline-block focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary rounded-sm"
                >
                  Launch first scan →
                </Link>
              }
            />
          ) : (
            <>
              {/* 4 Stat Cards Row */}
              <DashboardMetrics
                kpis={stats.kpis}
                severityBreakdown={stats.severityBreakdown}
                activePipelineCount={stats.kpis.connectedRepos.value > 0 ? 1 : 0}
                clearanceRate={stats.kpis.connectedRepos.value > 0 ? 100 : 0}
                daemonHealthy={!error}
              />

              {/* Two-Column Row: Security Activity (2/3) + Severity Spectrum (1/3) */}
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-gutter-md items-stretch">
                <div className="lg:col-span-2">
                  <ScanTrendsChart
                    data={stats.riskScoreSeries}
                    title="Security Activity"
                    subtitle="Open and resolved exposures overtime"
                  />
                </div>
                <div className="lg:col-span-1">
                  <SeverityDistributionChart
                    critical={stats.severityBreakdown.critical}
                    high={stats.severityBreakdown.high}
                    medium={stats.severityBreakdown.medium}
                    low={stats.severityBreakdown.low ?? 0}
                    globalRiskScore={stats.globalRiskScore}
                  />
                </div>
              </div>
            </>
          )}
        </section>

        {!loading && stats && (
          <>
            {/* ── Section 2: Telemetry & AI Fix Engine ── */}
            <section aria-label="Telemetry and AI Fix Engine" className="flex flex-col gap-gutter-md">
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-gutter-md items-stretch">
                <VulnHeatmap data={stats.vulnHeatmap} />
                <AIFixEngine data={stats.aiFixEngine} />
              </div>
            </section>

            {/* ── Section 3: Risk and Repositories ── */}
            <section aria-label="Risk and Repositories" className="flex flex-col gap-gutter-md">
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-gutter-md items-stretch">
                <RepoAtRisk repos={stats.reposAtRisk} />
                <SecurityRadar data={stats.securityRadar} />
              </div>

              <DashboardFilters
                filters={filters}
                onFilterChange={setFilters}
                onReset={() => setFilters(DEFAULT_FILTERS)}
                totalCount={stats.repoHealth.length}
                filteredCount={filteredRepos.length}
              />
              <RecentScansTable items={filteredRepos} pageSize={5} />
            </section>
          </>
        )}
      </div>
    </ProtectedShell>
  );
}
