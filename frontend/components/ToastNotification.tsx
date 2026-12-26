'use client';

import React, { createContext, useContext, useState, useCallback } from 'react';

export type ToastType = 'success' | 'error' | 'warning' | 'info';

export interface Toast {
  id: string;
  type: ToastType;
  title: string;
  message?: string;
  action?: {
    label: string;
    onClick: () => void;
  };
  duration?: number;
}

interface ToastContextValue {
  toasts: Toast[];
  addToast: (toast: Omit<Toast, 'id'>) => string;
  removeToast: (id: string) => void;
}

const ToastContext = createContext<ToastContextValue | undefined>(undefined);

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);

  const removeToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const addToast = useCallback(
    (toast: Omit<Toast, 'id'>) => {
      const id = Math.random().toString(36).substring(2, 9);
      const duration = toast.duration ?? 4500;
      const newToast: Toast = { ...toast, id };

      setToasts((prev) => [...prev, newToast]);

      if (duration > 0) {
        setTimeout(() => {
          removeToast(id);
        }, duration);
      }

      return id;
    },
    [removeToast]
  );

  return (
    <ToastContext.Provider value={{ toasts, addToast, removeToast }}>
      {children}
      <ToastContainer toasts={toasts} onRemove={removeToast} />
    </ToastContext.Provider>
  );
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) {
    throw new Error('useToast must be used within a ToastProvider');
  }
  return ctx;
}

function ToastContainer({
  toasts,
  onRemove,
}: {
  toasts: Toast[];
  onRemove: (id: string) => void;
}) {
  if (toasts.length === 0) return null;

  return (
    <div className="dashboard-theme fixed bottom-20 md:bottom-6 right-4 md:right-6 z-40 flex flex-col gap-gutter-sm max-w-md w-[calc(100vw-2rem)] sm:w-auto pointer-events-none">
      {toasts.map((toast) => (
        <ToastItem key={toast.id} toast={toast} onRemove={() => onRemove(toast.id)} />
      ))}
    </div>
  );
}

function ToastItem({ toast, onRemove }: { toast: Toast; onRemove: () => void }) {
  const config = {
    success: {
      icon: 'check_circle',
      iconClass: 'text-success',
    },
    error: {
      icon: 'error',
      iconClass: 'text-error',
    },
    warning: {
      icon: 'warning',
      iconClass: 'text-medium',
    },
    info: {
      icon: 'info',
      iconClass: 'text-accent',
    },
  }[toast.type];

  return (
    <div
      className="pointer-events-auto stitch-toast border rounded-md px-gutter-md py-gutter-sm flex items-start gap-gutter-sm shadow-sm animate-slide-in-right transition-all"
      role="status"
      aria-live="polite"
    >
      <span
        className={`material-symbols-outlined text-body-md shrink-0 mt-0.5 ${config.iconClass}`}
        aria-hidden="true"
      >
        {config.icon}
      </span>

      <div className="flex-1 min-w-0">
        <div className="font-body text-body-md font-medium text-on-surface leading-snug">
          {toast.title}
        </div>
        {toast.message && (
          <div className="font-body text-code-sm text-on-surface-variant mt-0.5 leading-relaxed">
            {toast.message}
          </div>
        )}
        {toast.action && (
          <button
            type="button"
            onClick={toast.action.onClick}
            className="mt-1.5 font-code text-label-md text-accent hover:underline inline-block focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary rounded-sm"
          >
            {toast.action.label} →
          </button>
        )}
      </div>

      <button
        type="button"
        onClick={onRemove}
        aria-label="Dismiss notification"
        className="text-on-surface-variant hover:text-on-surface flex items-center justify-center ml-gutter-xs transition-colors duration-state-change ease-state-change shrink-0 p-0.5 rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
      >
        <span className="material-symbols-outlined text-body-md" aria-hidden="true">
          close
        </span>
      </button>
    </div>
  );
}
