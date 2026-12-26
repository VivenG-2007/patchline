'use client';

import { useState, useRef, useEffect } from 'react';
import { Sun, Moon, Monitor, Check } from 'lucide-react';
import { useTheme, ThemeMode } from '@/context/ThemeContext';

export default function ThemeToggle({
  className = '',
  variant = 'default',
}: {
  className?: string;
  variant?: 'default' | 'stitch';
}) {
  const { theme, resolvedTheme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setDropdownOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const activeMode = mounted ? theme : 'dark';
  const activeTheme = mounted ? resolvedTheme : 'dark';

  const options: { mode: ThemeMode; label: string; icon: typeof Sun }[] = [
    { mode: 'dark', label: 'Dark (Obsidian)', icon: Moon },
    { mode: 'light', label: 'Light (Enterprise)', icon: Sun },
    { mode: 'system', label: 'System Theme', icon: Monitor },
  ];

  const isStitch = variant === 'stitch';

  return (
    <div className="relative inline-block" ref={menuRef}>
      <button
        type="button"
        suppressHydrationWarning
        onClick={() => setDropdownOpen((prev) => !prev)}
        aria-label={`Current theme: ${activeMode}. Click to change theme.`}
        title={`Current theme: ${activeMode} (${activeTheme})`}
        className={
          isStitch
            ? `w-9 h-9 rounded-full bg-surface-container-high border border-outline text-on-surface-variant hover:text-on-surface hover:border-accent flex items-center justify-center transition-colors duration-state-change ease-state-change focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ${className}`
            : `relative w-8 h-8 rounded-lg border border-border-default bg-bg-card hover:bg-bg-subtle text-text-secondary hover:text-text-primary transition-all flex items-center justify-center shadow-sm ${className}`
        }
      >
        {isStitch ? (
          <span
            className="material-symbols-outlined text-body-md transition-transform duration-300"
            aria-hidden="true"
          >
            {activeTheme === 'dark' ? 'dark_mode' : 'light_mode'}
          </span>
        ) : activeTheme === 'dark' ? (
          <Moon size={15} strokeWidth={1.75} className="text-accent-cyan transition-transform duration-300" />
        ) : (
          <Sun size={15} strokeWidth={1.75} className="text-accent-amber transition-transform duration-300" />
        )}
      </button>

      {dropdownOpen && (
        <div
          className={
            isStitch
              ? 'absolute right-0 mt-2 w-48 rounded-md bg-surface-container border border-outline shadow-lg py-1.5 z-50 animate-fade-rise-in'
              : 'absolute right-0 mt-2 w-48 rounded-xl bg-bg-card border border-border-default shadow-xl py-1.5 z-50 animate-fade-rise-in'
          }
        >
          <div
            className={
              isStitch
                ? 'px-3 py-1.5 text-label-sm font-label uppercase tracking-wider text-on-surface-variant border-b border-outline-variant mb-1'
                : 'px-3 py-1.5 text-[11px] font-mono uppercase tracking-wider text-text-muted border-b border-border-default mb-1'
            }
          >
            Interface Theme
          </div>
          {options.map(({ mode, label, icon: Icon }) => {
            const isSelected = theme === mode;
            return (
              <button
                key={mode}
                type="button"
                onClick={() => {
                  setTheme(mode);
                  setDropdownOpen(false);
                }}
                className={
                  isStitch
                    ? `w-full flex items-center justify-between px-3 py-2 text-body-md font-body transition-colors duration-state-change ease-state-change text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ${
                        isSelected
                          ? 'bg-primary-container text-accent font-medium'
                          : 'text-on-surface-variant hover:bg-surface-container-high hover:text-on-surface'
                      }`
                    : `w-full flex items-center justify-between px-3 py-2 text-xs transition-colors text-left ${
                        isSelected
                          ? 'bg-accent-cyan-soft text-accent-cyan font-medium'
                          : 'text-text-secondary hover:bg-bg-subtle hover:text-text-primary'
                      }`
                }
              >
                <div className="flex items-center gap-2.5">
                  <Icon size={14} strokeWidth={1.75} />
                  <span>{label}</span>
                </div>
                {isSelected && <Check size={13} strokeWidth={2.5} />}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
