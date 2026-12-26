'use client';

import { useId, useState } from 'react';
import { AlertCircle, RefreshCw, Copy, Check, Terminal } from 'lucide-react';

interface ErrorBannerProps {
  title?: string;
  message: string;
  category?: 'NETWORK' | 'GATEWAY' | 'STORAGE' | 'AUTH' | 'PARSER' | 'RATE_LIMIT';
  traceId?: string;
  onRetry?: () => void | Promise<void>;
  className?: string;
}

export default function ErrorBanner({
  title = 'Service Anomaly Encountered',
  message,
  category = 'GATEWAY',
  traceId,
  onRetry,
  className = '',
}: ErrorBannerProps) {
  const [retrying, setRetrying] = useState(false);
  const [copied, setCopied] = useState(false);
  const reactId = useId();
  const currentTraceId = traceId || `trc_${reactId.replace(/[^a-zA-Z0-9]/g, '').slice(0, 8)}`;

  const handleRetry = async () => {
    if (!onRetry || retrying) return;
    setRetrying(true);
    try {
      await onRetry();
    } finally {
      setRetrying(false);
    }
  };

  const copyTrace = () => {
    navigator.clipboard.writeText(`Error: ${message}\nTraceID: ${currentTraceId}\nCategory: ${category}`);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div
      role="alert"
      className={`relative overflow-hidden rounded-lg border border-error/30 bg-surface-container p-gutter-lg transition-all animate-fade-rise-in ${className}`}
    >
      <div className="absolute top-0 left-0 bottom-0 w-1.5 bg-error" />

      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 pl-1">
        <div className="flex items-start gap-3.5 flex-1 min-w-0">
          <div className="w-9 h-9 rounded-DEFAULT bg-error-container text-error flex items-center justify-center shrink-0 mt-0.5">
            <AlertCircle size={18} strokeWidth={2} />
          </div>

          <div className="space-y-1.5 flex-1 min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-title font-semibold text-on-surface text-body-md">{title}</span>
              <span className="font-label text-label-sm px-2 py-0.5 rounded-sm bg-error-container text-error uppercase tracking-wider font-medium">
                {category}
              </span>
            </div>

            <p className="text-body-md text-on-surface-variant leading-relaxed break-words">{message}</p>

            <div className="flex flex-wrap items-center gap-3 pt-1 text-code-sm font-code text-on-surface-variant">
              <span className="flex items-center gap-1.5">
                <Terminal size={12} className="text-on-surface-variant" />
                Trace: <span className="text-on-surface">{currentTraceId}</span>
              </span>
              <button
                type="button"
                onClick={copyTrace}
                className="inline-flex items-center gap-1 text-accent hover:underline transition-colors duration-state-change ease-state-change focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary rounded-sm"
                title="Copy trace details for debugging"
              >
                {copied ? <Check size={11} className="text-success" /> : <Copy size={11} />}
                {copied ? 'Copied' : 'Copy Trace'}
              </button>
            </div>
          </div>
        </div>

        {onRetry && (
          <div className="shrink-0 flex sm:self-center">
            <button
              type="button"
              onClick={handleRetry}
              disabled={retrying}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-DEFAULT bg-surface-container-high border border-outline hover:border-accent text-on-surface text-label-md font-label transition-all active:scale-95 disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            >
              <RefreshCw size={13} className={retrying ? 'motion-safe:animate-spin text-accent' : 'text-on-surface-variant'} />
              {retrying ? 'Retrying…' : 'Retry Request'}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
