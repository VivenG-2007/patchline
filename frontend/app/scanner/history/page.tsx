'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import ProtectedShell from '@/components/ProtectedShell';
import ErrorBanner from '@/components/ErrorBanner';
import RemediationVelocityChart, { VelocityPoint } from '@/components/scanner/RemediationVelocityChart';
import ScanHistoryRow, { ScanRecord } from '@/components/scanner/ScanHistoryRow';
import { scannerApi } from '@/lib/api';

export default function ScanHistoryPage() {
  const [records, setRecords] = useState<ScanRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = () => {
    setLoading(true);
    setError(null);
    scannerApi
      .history(50)
      .then(({ data }) => {
        const raw = data?.history ?? data ?? [];
        if (Array.isArray(raw)) {
          const getTime = (iso?: string | null) => {
            if (!iso) return 0;
            const t = new Date(iso).getTime();
            return isNaN(t) ? 0 : t;
          };
          const sorted = [...raw].sort((a, b) => getTime(b.scannedAt) - getTime(a.scannedAt));
          setRecords(sorted);
        } else {
          setRecords([]);
        }
      })
      .catch((err: any) => {
        setError(
          err?.response?.data?.error?.message ??
            'Failed to load scan history — ensure ai-storage service is reachable.'
        );
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
  }, []);

  const velocitySeries = useMemo<VelocityPoint[]>(() => {
    const byDay = new Map<string, VelocityPoint>();
    const dayLabel = (iso: string) => {
      const d = new Date(iso);
      return {
        key: d.toISOString().slice(0, 10),
        label: d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
      };
    };
    for (const r of records) {
      if (r.scannedAt) {
        const { key, label } = dayLabel(r.scannedAt);
        const entry = byDay.get(key) ?? { day: label, found: 0, fixed: 0, sortKey: key };
        entry.found += r.findingsCount || 0;
        byDay.set(key, entry);
      }
      if (r.fixedAt) {
        const { key, label } = dayLabel(r.fixedAt);
        const entry = byDay.get(key) ?? { day: label, found: 0, fixed: 0, sortKey: key };
        entry.fixed += 1;
        byDay.set(key, entry);
      }
    }
    return Array.from(byDay.values())
      .sort((a, b) => a.sortKey.localeCompare(b.sortKey))
      .slice(-14);
  }, [records]);

  return (
    <ProtectedShell>
      <div className="w-full max-w-[1000px] mx-auto flex flex-col gap-gutter-lg">
        {/* SECTION 1: HEADER */}
        <section
          aria-labelledby="history-title"
          className="flex flex-col md:flex-row md:items-end justify-between gap-gutter-md border-b border-outline pb-gutter-lg"
        >
          <div className="flex flex-col gap-gutter-xs max-w-xl">
            <span className="font-code text-label-sm uppercase tracking-wider text-soft-accent">
              AZURE BLOB · MONGODB TELEMETRY
            </span>
            <h1
              id="history-title"
              className="font-headline text-headline-lg-mobile sm:text-headline-lg text-on-surface"
            >
              Audit Logs &amp; Scan History
            </h1>
            <p className="font-body text-body-md text-on-surface-variant text-pretty">
              Comprehensive historical ledger of all deterministic SAST scans, GPT-4.1 mini patches, and regression verification passes.
            </p>
          </div>

          <Link
            href="/scanner"
            className="self-start md:self-auto dash-btn-primary inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-sm rounded-DEFAULT font-body text-label-lg shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-surface"
          >
            <span className="material-symbols-outlined text-body-md" aria-hidden="true">
              add
            </span>
            <span>New Scan</span>
          </Link>
        </section>

        {error && <ErrorBanner message={error} category="STORAGE" onRetry={load} />}

        {/* SECTION 2: REMEDIATION VELOCITY CHART */}
        <RemediationVelocityChart
          data={velocitySeries}
          loading={loading}
          windowLabel="14-day window"
        />

        {/* SECTION 3: SCAN HISTORY LIST */}
        <section aria-label="Scan History Ledger" className="flex flex-col gap-3">
          {loading ? (
            <div className="flex flex-col gap-3" aria-label="Loading scan history">
              {[0, 1, 2].map((i) => (
                <div
                  key={i}
                  className="h-[88px] rounded-lg bg-surface-container border border-outline skeleton-obsidian"
                />
              ))}
            </div>
          ) : records.length === 0 ? (
            <div className="bg-surface-container border border-outline rounded-lg px-gutter-lg py-14 flex flex-col items-center text-center gap-gutter-sm">
              <div className="w-11 h-11 rounded-DEFAULT bg-surface-container-high border border-outline flex items-center justify-center text-on-surface-variant">
                <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                  history
                </span>
              </div>
              <p className="font-body text-label-lg text-on-surface">No scans yet</p>
              <p className="font-body text-body-md text-on-surface-variant max-w-sm">
                Execute your first scan on the Scanner page to populate the history ledger.
              </p>
              <Link
                href="/scanner"
                className="mt-gutter-xs dash-btn-primary inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-sm rounded-DEFAULT font-body text-label-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              >
                <span className="material-symbols-outlined text-body-md" aria-hidden="true">
                  add
                </span>
                <span>New Scan</span>
              </Link>
            </div>
          ) : (
            <ul className="flex flex-col gap-3 list-none p-0 m-0">
              {records.map((record) => (
                <ScanHistoryRow key={record.scanId} record={record} />
              ))}
            </ul>
          )}
        </section>
      </div>
    </ProtectedShell>
  );
}
