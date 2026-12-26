'use client';

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Search, ShieldAlert, X } from 'lucide-react';
import { mainApi } from '@/lib/api';

interface SearchResult {
  scanId: string;
  findingId: string;
  repo: string;
  title: string;
  file: string;
  severity: string;
  status: string;
}

const SEVERITY_CLASSES: Record<string, string> = {
  CRITICAL: 'text-error bg-error-container',
  HIGH: 'text-high bg-surface-container-high',
  MEDIUM: 'text-medium bg-surface-container-high',
  LOW: 'text-on-surface-variant bg-surface-container-high',
};

export default function CommandSearch() {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<SearchResult[]>([]);
  const [loading, setLoading] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const dialogRef = useRef<HTMLDivElement>(null);
  const prevFocusRef = useRef<HTMLElement | null>(null);
  const router = useRouter();

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
        e.preventDefault();
        setOpen((v) => !v);
      }
      if (e.key === 'Escape') setOpen(false);
    }
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, []);

  useEffect(() => {
    if (open) {
      prevFocusRef.current = document.activeElement as HTMLElement | null;
      setTimeout(() => inputRef.current?.focus(), 50);
    } else {
      setQuery('');
      setResults([]);
      prevFocusRef.current?.focus?.();
    }
  }, [open]);

  const handleDialogKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key !== 'Tab' || !dialogRef.current) return;
    const focusables = dialogRef.current.querySelectorAll<HTMLElement>(
      'a[href], button:not([disabled]), input:not([disabled]), [tabindex]:not([tabindex="-1"])'
    );
    if (focusables.length === 0) return;
    const first = focusables[0];
    const last = focusables[focusables.length - 1];
    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault();
      first.focus();
    }
  };

  useEffect(() => {
    if (!query.trim()) {
      setResults([]);
      return;
    }
    setLoading(true);
    const handle = setTimeout(async () => {
      try {
        const { data } = await mainApi.get('/api/proxy/api/v1/search', { params: { q: query, limit: 8 } });
        setResults(data.results || []);
      } catch {
        setResults([]);
      } finally {
        setLoading(false);
      }
    }, 250);
    return () => clearTimeout(handle);
  }, [query]);

  if (!open) {
    return (
      <>
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label="Open command search"
          className="hidden sm:flex items-center gap-gutter-sm w-full bg-surface-container-high border border-outline rounded-DEFAULT px-gutter-sm py-gutter-xs text-body-md font-body text-on-surface-variant hover:border-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary transition-colors duration-state-change ease-state-change"
        >
          <span className="material-symbols-outlined text-body-md text-on-surface-variant shrink-0" aria-hidden="true">
            search
          </span>
          <span className="flex-1 text-left truncate">Search findings, repos, or logs...</span>
          <kbd className="font-code text-code-sm text-on-surface-variant bg-surface border border-outline rounded-sm px-gutter-xs shrink-0">
            ⌘K
          </kbd>
        </button>
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label="Open command search"
          className="sm:hidden ml-auto w-9 h-9 rounded-full bg-surface-container-high border border-outline text-on-surface-variant hover:text-on-surface hover:border-accent flex items-center justify-center transition-colors duration-state-change ease-state-change focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
        >
          <span className="material-symbols-outlined text-body-md" aria-hidden="true">
            search
          </span>
        </button>
      </>
    );
  }

  return (
    <div
      className="fixed inset-0 z-[100] bg-black/60 flex items-start justify-center pt-[12vh] px-4 animate-fade-in"
      onClick={() => setOpen(false)}
      role="dialog"
      aria-modal="true"
      aria-label="Search findings and repositories"
    >
      <div
        ref={dialogRef}
        onKeyDown={handleDialogKeyDown}
        className="w-full max-w-xl bg-surface-container border border-outline rounded-lg shadow-2xl overflow-hidden animate-fade-rise-in"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-3 px-4 py-3.5 border-b border-outline-variant">
          <Search size={16} className="text-on-surface-variant shrink-0" strokeWidth={1.75} />
          <input
            ref={inputRef}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search findings, repos, or logs..."
            aria-label="Search query"
            className="flex-1 bg-transparent outline-none text-body-md font-code text-on-surface placeholder:text-on-surface-variant"
          />
          <button
            type="button"
            onClick={() => setOpen(false)}
            aria-label="Close search"
            className="text-on-surface-variant hover:text-on-surface p-1 rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          >
            <X size={16} />
          </button>
        </div>

        <div className="max-h-96 overflow-y-auto">
          {loading ? (
            <div className="px-4 py-8 text-center text-code-sm font-code text-on-surface-variant">
              Searching repository index…
            </div>
          ) : query && results.length === 0 ? (
            <div className="px-4 py-8 text-center text-code-sm font-code text-on-surface-variant">
              No matching records for &ldquo;{query}&rdquo;
            </div>
          ) : results.length > 0 ? (
            results.map((r) => (
              <button
                key={`${r.scanId}-${r.findingId}`}
                type="button"
                onClick={() => {
                  setOpen(false);
                  router.push(`/scanner/history?scanId=${encodeURIComponent(r.scanId)}`);
                }}
                className="w-full flex items-center gap-3 px-4 py-3 hover:bg-surface-container-high transition-colors duration-state-change ease-state-change text-left border-b border-outline-variant last:border-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              >
                <div
                  className={`w-7 h-7 rounded-DEFAULT shrink-0 flex items-center justify-center ${
                    SEVERITY_CLASSES[r.severity] || SEVERITY_CLASSES.LOW
                  }`}
                >
                  <ShieldAlert size={13} strokeWidth={2} />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="text-label-md font-body font-semibold text-on-surface truncate">{r.title}</div>
                  <div className="text-code-sm text-on-surface-variant truncate font-code">
                    {r.repo} · {r.file}
                  </div>
                </div>
                <span className="font-label text-label-sm uppercase text-on-surface-variant shrink-0">{r.severity}</span>
              </button>
            ))
          ) : (
            <div className="px-4 py-8 text-center text-code-sm font-code text-on-surface-variant">
              Type to search across every indexed security finding.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
