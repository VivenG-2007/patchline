'use client';

import React, { useState } from 'react';
import ProtectedShell from '@/components/ProtectedShell';
import SimpleRepoSelector, { VOICE_REPOS } from '@/components/intelligence/SimpleRepoSelector';
import VoiceOrbPlaceholder from '@/components/intelligence/VoiceOrbPlaceholder';

type VoiceStatusLabel = 'Listening' | 'Connecting…' | 'Thinking…' | 'Speaking' | 'Muted';

const STATUS_VARIANTS: VoiceStatusLabel[] = [
  'Connecting…',
  'Thinking…',
  'Speaking',
  'Muted',
];

export default function CodebaseIntelligencePage() {
  const [selectedRepoId, setSelectedRepoId] = useState<string | null>(VOICE_REPOS[0].id);
  const [sessionActive, setSessionActive] = useState(false);
  const [muted, setMuted] = useState(false);
  const [statusLabel, setStatusLabel] = useState<VoiceStatusLabel>('Listening');

  const canStart = Boolean(selectedRepoId);

  const handleStartSession = () => {
    if (!canStart) return;
    setMuted(false);
    setStatusLabel('Listening');
    setSessionActive(true);
  };

  const handleEndSession = () => {
    setSessionActive(false);
    setMuted(false);
    setStatusLabel('Listening');
  };

  const handleToggleMute = () => {
    setMuted((prev) => {
      const next = !prev;
      setStatusLabel(next ? 'Muted' : 'Listening');
      return next;
    });
  };

  return (
    <ProtectedShell>
      <div className="min-h-[calc(100vh-128px)] flex flex-col items-center justify-center py-6">
        <div className="relative w-full max-w-[640px] mx-auto flex flex-col items-center">
          <section
            aria-label={sessionActive ? 'Active voice session' : 'Start voice session'}
            className="w-full flex flex-col items-center text-center gap-7"
          >
            {!sessionActive && (
              <header className="flex flex-col items-center gap-2">
                <p className="font-label text-label-sm uppercase text-soft-accent">
                  CODEBASE INTELLIGENCE
                </p>
                <h1 className="font-headline text-headline-lg-mobile sm:text-headline-lg text-on-surface">
                  Talk to your codebase
                </h1>
                <p className="font-body text-body-md text-on-surface-variant">
                  Pick a repository, then ask anything out loud.
                </p>
              </header>
            )}

            <SimpleRepoSelector
              selectedId={selectedRepoId}
              onSelect={setSelectedRepoId}
              locked={sessionActive}
            />

            {/* Single persistent orb container: frozen & dimmed when idle, .is-active when running */}
            <VoiceOrbPlaceholder active={sessionActive} />

            {!sessionActive ? (
              <div className="flex flex-col items-center gap-2">
                <button
                  type="button"
                  disabled={!canStart}
                  onClick={handleStartSession}
                  className={`h-11 px-6 rounded-DEFAULT inline-flex items-center justify-center gap-2 font-body text-label-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ${
                    canStart
                      ? 'dash-btn-primary'
                      : 'bg-surface-container-high border border-outline text-muted-disabled cursor-not-allowed'
                  }`}
                >
                  <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                    mic
                  </span>
                  <span>Start voice session</span>
                </button>

                {!canStart && (
                  <p className="font-body text-[13px] text-on-surface-variant">
                    Select a repository first
                  </p>
                )}
              </div>
            ) : (
              <>
                {/* Single status label */}
                <p
                  data-slot="voice-status"
                  role="status"
                  className="font-headline text-title-md text-on-surface"
                >
                  {statusLabel}
                </p>

                {/* Control row: Mute + End session */}
                <div
                  data-slot="voice-controls"
                  className="flex flex-wrap items-center justify-center gap-3"
                >
                  <button
                    type="button"
                    onClick={handleToggleMute}
                    aria-pressed={muted}
                    className={`h-11 px-5 rounded-DEFAULT border inline-flex items-center justify-center gap-2 font-body text-label-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ${
                      muted
                        ? 'bg-surface-container-high border-primary text-on-surface'
                        : 'bg-surface-container border-outline text-on-surface hover:border-accent'
                    }`}
                  >
                    <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                      {muted ? 'mic_off' : 'mic'}
                    </span>
                    <span>Mute</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleEndSession}
                    className="h-11 px-5 rounded-DEFAULT bg-error-container border border-error/40 text-on-error-container hover:border-error inline-flex items-center justify-center gap-2 font-body text-label-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-error"
                  >
                    <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                      call_end
                    </span>
                    <span>End session</span>
                  </button>
                </div>

                {/* Small mic caption */}
                <p className="font-label text-[12px] text-on-surface-variant -mt-4">
                  {muted ? 'Mic is muted' : 'Mic is on'}
                </p>
              </>
            )}
          </section>

          {/* Small status label variant examples beside State B */}
          {sessionActive && (
            <aside
              aria-label="Status label variants"
              className="mt-8 lg:mt-0 lg:absolute lg:left-[calc(100%+20px)] lg:top-1/2 lg:-translate-y-1/2 w-full max-w-[380px] lg:w-[152px] rounded-lg bg-surface-container border border-outline p-3 flex flex-col gap-2"
            >
              <span className="font-label text-[10px] uppercase text-on-surface-variant">
                Status variants
              </span>
              <div className="flex flex-wrap lg:flex-col gap-1.5">
                {STATUS_VARIANTS.map((variant) => {
                  const active = statusLabel === variant;
                  return (
                    <button
                      key={variant}
                      type="button"
                      onClick={() => {
                        if (active) {
                          setStatusLabel('Listening');
                          setMuted(false);
                        } else {
                          setStatusLabel(variant);
                          setMuted(variant === 'Muted');
                        }
                      }}
                      aria-pressed={active}
                      className={`px-2.5 py-1 rounded-full border font-label text-[11px] text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ${
                        active
                          ? 'bg-surface-container-high border-primary text-on-surface'
                          : 'bg-surface border-outline text-on-surface-variant hover:text-on-surface'
                      }`}
                    >
                      {variant}
                    </button>
                  );
                })}
              </div>
            </aside>
          )}
        </div>
      </div>
    </ProtectedShell>
  );
}
