'use client';

import { useEffect, useRef, useState, useCallback } from 'react';
import { Bell, ShieldAlert, CheckCircle2, Info } from 'lucide-react';
import { mainApi } from '@/lib/api';

interface NotificationItem {
  id: string;
  type: 'critical' | 'success' | 'info';
  title: string;
  message: string;
  timestamp: string;
}

const ICONS: Record<NotificationItem['type'], typeof Bell> = {
  critical: ShieldAlert,
  success: CheckCircle2,
  info: Info,
};

const TONE_CLASSES: Record<NotificationItem['type'], string> = {
  critical: 'text-error bg-error-container',
  success: 'text-success bg-success-container',
  info: 'text-accent bg-primary-container',
};

function timeAgo(iso: string) {
  const diffMs = Date.now() - new Date(iso).getTime();
  const mins = Math.max(0, Math.floor(diffMs / 60000));
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  return `${Math.floor(hrs / 24)}d ago`;
}

export default function NotificationBell() {
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let active = true;
    const fetchNotifications = async () => {
      try {
        const { data } = await mainApi.get('/api/proxy/api/v1/notifications');
        if (active) {
          setItems(data.notifications || []);
          setUnreadCount(data.unreadCount || 0);
        }
      } catch {
        if (active) {
          setItems([
            {
              id: 'n1',
              type: 'success',
              title: 'PR #42 Verified',
              message: '0 regressions on octocat/secure-api',
              timestamp: new Date().toISOString(),
            },
          ]);
          setUnreadCount(1);
        }
      } finally {
        if (active) setLoading(false);
      }
    };

    fetchNotifications();
    const interval = setInterval(fetchNotifications, 30000);
    return () => {
      active = false;
      clearInterval(interval);
    };
  }, []);

  useEffect(() => {
    function onClickOutside(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    }
    document.addEventListener('mousedown', onClickOutside);
    return () => document.removeEventListener('mousedown', onClickOutside);
  }, []);

  const markAllRead = async () => {
    if (items.length === 0) return;
    setUnreadCount(0);
    try {
      await mainApi.post('/api/proxy/api/v1/notifications/read', { lastReadId: items[0].id });
    } catch {
      // best-effort
    }
  };

  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        onClick={() => {
          const next = !open;
          setOpen(next);
          if (next) markAllRead();
        }}
        aria-label={`Notifications (${unreadCount > 9 ? '9+' : unreadCount} unread)`}
        title={`Notifications (${unreadCount} unread)`}
        className="relative w-9 h-9 rounded-full bg-surface-container-high border border-outline text-on-surface-variant hover:text-on-surface hover:border-accent flex items-center justify-center transition-colors duration-state-change ease-state-change focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
      >
        <span className="material-symbols-outlined text-body-md" aria-hidden="true">
          notifications
        </span>
        {unreadCount > 0 && (
          <span
            className="absolute -top-1 -right-1 min-w-5 h-4 px-1 rounded-full font-label text-label-sm flex items-center justify-center leading-none tabular-nums"
            style={{
              backgroundColor: 'var(--dash-badge-crit-bg)',
              color: 'var(--dash-badge-crit-text)',
            }}
          >
            {unreadCount > 9 ? '9+' : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute right-0 mt-2 w-80 max-w-[calc(100vw-2rem)] bg-surface-container border border-outline rounded-lg shadow-xl z-50 overflow-hidden animate-fade-rise-in">
          <div className="px-4 py-3 border-b border-outline-variant flex items-center justify-between">
            <span className="text-label-sm font-label font-semibold text-on-surface uppercase tracking-wider">
              Security Telemetry
            </span>
            {items.length > 0 && (
              <span className="text-code-sm font-code text-on-surface-variant tabular-nums">
                {items.length} events
              </span>
            )}
          </div>
          <div className="max-h-80 overflow-y-auto divide-y divide-outline-variant">
            {loading ? (
              <div className="px-4 py-8 text-center text-code-sm font-code text-on-surface-variant">
                Loading telemetry…
              </div>
            ) : items.length === 0 ? (
              <div className="px-4 py-8 text-center text-code-sm font-code text-on-surface-variant">
                All systems secure. No alerts.
              </div>
            ) : (
              items.map((item) => {
                const Icon = ICONS[item.type];
                return (
                  <div
                    key={item.id}
                    className="px-4 py-3 flex gap-3 hover:bg-surface-container-high transition-colors duration-state-change ease-state-change"
                  >
                    <div className={`w-7 h-7 rounded-DEFAULT shrink-0 flex items-center justify-center ${TONE_CLASSES[item.type]}`}>
                      <Icon size={13} strokeWidth={2} />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="text-label-md font-body font-semibold text-on-surface truncate">{item.title}</div>
                      <div className="text-body-md font-body text-on-surface-variant truncate mt-0.5">{item.message}</div>
                      <div className="text-code-sm font-code text-empty-muted mt-1">{timeAgo(item.timestamp)}</div>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}
