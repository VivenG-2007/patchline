'use client';

import React, { useEffect, useRef, useState } from 'react';
import dynamic from 'next/dynamic';

interface VoiceOrbProps {
  active: boolean;
  theme: 'dark' | 'light';
  /** When true (AI is answering/speaking), periodically stirs particles in random directions inside the orb. */
  speaking?: boolean;
}

function StaticFallbackRing() {
  return (
    <div
      aria-hidden="true"
      className="w-[70%] h-[70%] rounded-full voice-orb-surface"
    />
  );
}

const CrystalizedBall = dynamic(() => import('./CrystalizedBall'), {
  ssr: false,
  loading: () => (
    <div className="w-full h-full flex items-center justify-center">
      <StaticFallbackRing />
    </div>
  ),
});

function detectWebGL2(): boolean {
  if (typeof document === 'undefined') return false;
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2');
    if (!gl) return false;
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return true;
  } catch {
    return false;
  }
}

export default function VoiceOrb({ active, theme, speaking = false }: VoiceOrbProps) {
  const wrapperRef = useRef<HTMLDivElement | null>(null);
  const [webgl2Available, setWebgl2Available] = useState<boolean | null>(null);
  const [reducedMotion, setReducedMotion] = useState(false);

  useEffect(() => {
    setWebgl2Available(detectWebGL2());
    const mq = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    if (!mq) return;
    setReducedMotion(mq.matches);
    const onChange = (e: MediaQueryListEvent) => setReducedMotion(e.matches);
    mq.addEventListener?.('change', onChange);
    return () => mq.removeEventListener?.('change', onChange);
  }, []);

  // When the AI is answering/speaking, dispatch synthetic kicks in the lower
  // hemisphere so CrystalizedBall's dense bottom particle pool surges upward,
  // collides with the orb rim, and rebounds back down to the bottom.
  useEffect(() => {
    if (!active || !speaking || reducedMotion || !webgl2Available) return;

    const triggerBottomPulse = () => {
      const el = wrapperRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;

      // Focus pulses across the dense bottom arc (y in 0.56..0.76 of container)
      const angle = Math.PI * (0.15 + Math.random() * 0.7); // lower hemisphere arc
      const dist = 0.14 + Math.random() * 0.16;
      const clientX = rect.left + rect.width * (0.5 + Math.cos(angle) * dist);
      const clientY = rect.top + rect.height * (0.5 + Math.sin(angle) * dist);

      window.dispatchEvent(
        new PointerEvent('pointermove', { clientX, clientY, bubbles: false })
      );
      window.dispatchEvent(
        new PointerEvent('pointerdown', { clientX, clientY, bubbles: false })
      );
    };

    triggerBottomPulse();
    const timer = window.setInterval(triggerBottomPulse, 620);
    return () => {
      window.clearInterval(timer);
      window.dispatchEvent(new PointerEvent('pointerout', { relatedTarget: null }));
    };
  }, [active, speaking, reducedMotion, webgl2Available]);

  const effectiveActive = active && !reducedMotion;

  return (
    <div
      ref={wrapperRef}
      data-slot="voice-orb"
      role="img"
      aria-label={active ? 'Active voice session orb' : 'Idle voice session orb'}
      className="pointer-events-none relative mx-auto -my-6 aspect-square w-full max-w-[360px] xl:max-w-[400px]"
    >
      <div
        className={`w-full h-full flex items-center justify-center transition-opacity duration-[400ms] ${
          active ? 'opacity-100' : 'opacity-55'
        }`}
      >
        {webgl2Available === false ? (
          <StaticFallbackRing />
        ) : webgl2Available === true ? (
          <CrystalizedBall
            theme={theme}
            paused={!effectiveActive}
            interactive={effectiveActive}
            className="w-full h-full"
          />
        ) : (
          <StaticFallbackRing />
        )}
      </div>
    </div>
  );
}
