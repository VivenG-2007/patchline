'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';

export interface SidebarNavItem {
  href: string;
  label: string;
  icon: string;
}

interface SidebarRailProps {
  items: readonly SidebarNavItem[];
  pathname: string | null;
  setupIncomplete: boolean;
  isRouteActive: (pathname: string | null, href: string) => boolean;
}

const OPEN_DELAY_MS = 100;
const CLOSE_DELAY_MS = 150;

function supportsFineHover(): boolean {
  if (typeof window === 'undefined' || !window.matchMedia) return false;
  return window.matchMedia('(hover: hover) and (pointer: fine)').matches;
}

function SidebarRailInner({
  items,
  pathname,
  setupIncomplete,
  isRouteActive,
}: SidebarRailProps) {
  const [expanded, setExpanded] = useState(false);
  const [isTransitioning, setIsTransitioning] = useState(false);

  const asideRef = useRef<HTMLElement | null>(null);
  const openTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const closeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pointerInsideRef = useRef(false);
  const focusInsideRef = useRef(false);

  const clearTimers = () => {
    if (openTimerRef.current) {
      clearTimeout(openTimerRef.current);
      openTimerRef.current = null;
    }
    if (closeTimerRef.current) {
      clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
  };

  useEffect(() => {
    return () => {
      clearTimers();
    };
  }, []);

  const setExpandedTracked = (next: boolean) => {
    setExpanded((prev) => {
      if (prev !== next) setIsTransitioning(true);
      return next;
    });
  };

  const handlePointerEnter = (e: React.PointerEvent<HTMLElement>) => {
    if (e.pointerType === 'touch' || !supportsFineHover()) return;
    pointerInsideRef.current = true;
    clearTimers();
    openTimerRef.current = setTimeout(() => {
      setExpandedTracked(true);
    }, OPEN_DELAY_MS);
  };

  const handlePointerLeave = (e: React.PointerEvent<HTMLElement>) => {
    if (e.pointerType === 'touch' || !supportsFineHover()) return;
    pointerInsideRef.current = false;
    clearTimers();
    if (focusInsideRef.current) return;
    closeTimerRef.current = setTimeout(() => {
      if (!pointerInsideRef.current && !focusInsideRef.current) {
        setExpandedTracked(false);
      }
    }, CLOSE_DELAY_MS);
  };

  const handleFocus = () => {
    focusInsideRef.current = true;
    clearTimers();
    setExpandedTracked(true);
  };

  const handleBlur = (e: React.FocusEvent<HTMLElement>) => {
    if (asideRef.current && e.relatedTarget && asideRef.current.contains(e.relatedTarget as Node)) {
      return;
    }
    focusInsideRef.current = false;
    if (!pointerInsideRef.current) {
      clearTimers();
      setExpandedTracked(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLElement>) => {
    if (e.key === 'Escape' && !pointerInsideRef.current) {
      clearTimers();
      focusInsideRef.current = false;
      setExpandedTracked(false);
    }
  };

  const settingsActive = pathname === '/onboarding';

  return (
    <aside
      ref={asideRef}
      data-expanded={expanded ? 'true' : 'false'}
      onPointerEnter={handlePointerEnter}
      onPointerLeave={handlePointerLeave}
      onFocus={handleFocus}
      onBlur={handleBlur}
      onKeyDown={handleKeyDown}
      onTransitionEnd={(e) => {
        if (e.propertyName === 'width') setIsTransitioning(false);
      }}
      style={isTransitioning ? { willChange: 'width' } : undefined}
      className={`sidebar-rail hidden md:flex md:fixed md:inset-y-0 md:left-0 z-30 bg-surface-container border-r border-outline flex-col py-gutter-md px-2 justify-between overflow-hidden ${
        expanded ? 'w-52' : 'w-14'
      }`}
    >
      <div className="flex flex-col gap-gutter-lg w-full">
        {/* Top Logo Row (icon locked in 40px column) */}
        <Link
          href="/dashboard"
          aria-label="PatchLine AI Home"
          title={expanded ? undefined : 'PatchLine AI'}
          className="h-10 w-full flex items-center gap-3 rounded-DEFAULT overflow-hidden group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
        >
          <span className="w-10 h-10 shrink-0 flex items-center justify-center">
            <span className="w-9 h-9 rounded-full bg-surface-container-high border border-primary/50 group-hover:border-accent flex items-center justify-center text-accent transition-colors duration-state-change ease-state-change">
              <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                shield
              </span>
            </span>
          </span>
          <span className="sidebar-label flex items-center gap-1.5 min-w-0 pr-2 whitespace-nowrap">
            <span className="font-headline text-[15px] leading-5 font-semibold text-on-surface truncate">
              PatchLine
            </span>
            <span className="font-label text-[10px] leading-4 px-1.5 py-0.2 rounded-sm bg-primary/15 border border-primary/40 text-soft-accent uppercase shrink-0">
              AI
            </span>
          </span>
        </Link>

        {/* Primary Navigation Links */}
        <nav aria-label="Primary navigation" className="flex flex-col gap-gutter-sm w-full">
          {items.map(({ href, label, icon }) => {
            const active = isRouteActive(pathname, href);
            return (
              <Link
                key={href}
                href={href}
                aria-label={label}
                aria-current={active ? 'page' : undefined}
                title={expanded ? undefined : label}
                className={`h-10 w-full rounded-DEFAULT flex items-center gap-3 overflow-hidden transition-colors duration-state-change ease-state-change focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ${
                  active
                    ? 'bg-surface-container-high border border-primary text-accent'
                    : 'text-on-surface-variant hover:text-on-surface hover:bg-surface-container-high border border-transparent'
                }`}
              >
                <span className="w-10 h-10 shrink-0 flex items-center justify-center">
                  <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                    {icon}
                  </span>
                </span>
                <span
                  className={`sidebar-label font-body text-[14px] leading-5 whitespace-nowrap truncate pr-3 ${
                    active ? 'font-semibold text-on-surface' : 'font-normal'
                  }`}
                >
                  {label}
                </span>
              </Link>
            );
          })}

          {setupIncomplete && (
            <Link
              href="/onboarding"
              aria-label="Finish Setup"
              title={expanded ? undefined : 'Finish Setup'}
              className="h-10 w-full mt-1 rounded-DEFAULT border border-dashed border-medium text-medium hover:bg-surface-container-high flex items-center gap-3 overflow-hidden transition-colors duration-state-change ease-state-change focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            >
              <span className="w-10 h-10 shrink-0 flex items-center justify-center">
                <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                  radio_button_checked
                </span>
              </span>
              <span className="sidebar-label font-body text-[14px] leading-5 font-medium whitespace-nowrap truncate pr-3 text-medium">
                Finish Setup
              </span>
            </Link>
          )}
        </nav>
      </div>

      {/* Settings pinned at bottom */}
      <Link
        href="/onboarding"
        aria-label="Settings"
        title={expanded ? undefined : 'Settings'}
        aria-current={settingsActive ? 'page' : undefined}
        className={`h-10 w-full rounded-DEFAULT flex items-center gap-3 overflow-hidden transition-colors duration-state-change ease-state-change focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ${
          settingsActive
            ? 'bg-surface-container-high border border-primary text-accent'
            : 'text-on-surface-variant hover:text-on-surface hover:bg-surface-container-high border border-transparent'
        }`}
      >
        <span className="w-10 h-10 shrink-0 flex items-center justify-center">
          <span className="material-symbols-outlined text-title-md" aria-hidden="true">
            settings
          </span>
        </span>
        <span
          className={`sidebar-label font-body text-[14px] leading-5 whitespace-nowrap truncate pr-3 ${
            settingsActive ? 'font-semibold text-on-surface' : 'font-normal'
          }`}
        >
          Settings
        </span>
      </Link>
    </aside>
  );
}

const SidebarRail = React.memo(SidebarRailInner);
export default SidebarRail;
