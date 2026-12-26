import React from 'react';

interface OrbParticleSpec {
  id: number;
  x: string;
  y: string;
  size: string;
  duration: string;
  delay: string;
  sway: string;
  rise: string;
  isLight: boolean;
  isTwinkle: boolean;
  desktopOnly: boolean;
}

// Deterministic seeded generator: 60 particles on desktop, 40 on mobile (<640px)
function createOrbParticles(): OrbParticleSpec[] {
  const list: OrbParticleSpec[] = [];
  let seed = 84731;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 0xffffffff;
  };

  for (let i = 0; i < 60; i++) {
    const x = `${(rand() * 100).toFixed(2)}%`;
    // sqrt(random) * 100% concentrates particles denser toward the bottom
    const y = `${(Math.sqrt(rand()) * 100).toFixed(2)}%`;
    const size = rand() > 0.55 ? '3px' : '2px';
    const duration = `${(4 + rand() * 5).toFixed(2)}s`;
    const delay = `${(rand() * 9).toFixed(2)}s`;
    const sway = `${((rand() * 24) - 12).toFixed(1)}px`;
    const rise = `${(-40 - rand() * 30).toFixed(1)}px`;

    list.push({
      id: i,
      x,
      y,
      size,
      duration,
      delay,
      sway,
      rise,
      isLight: i % 5 === 0,
      isTwinkle: i % 6 === 0,
      desktopOnly: i >= 40,
    });
  }

  return list;
}

const ORB_PARTICLES = createOrbParticles();

interface VoiceOrbPlaceholderProps {
  active?: boolean;
}

export default function VoiceOrbPlaceholder({ active = false }: VoiceOrbPlaceholderProps) {
  return (
    <div
      data-slot="voice-orb"
      role="img"
      aria-label={active ? 'Active voice session orb' : 'Idle voice session orb'}
      className={`voice-orb-surface relative w-[240px] h-[240px] sm:w-[320px] sm:h-[320px] rounded-full overflow-hidden shrink-0 ${
        active ? 'is-active' : ''
      }`}
    >
      <div data-slot="orb-particles" className="orb-particles" aria-hidden="true">
        {ORB_PARTICLES.map((p) => {
          const classes = [
            p.isLight ? 'orb-particle-light' : '',
            p.isTwinkle ? 'orb-particle-twinkle' : '',
            p.desktopOnly ? 'orb-particle-desktop' : '',
          ]
            .filter(Boolean)
            .join(' ');

          const style = {
            '--x': p.x,
            '--y': p.y,
            '--s': p.size,
            '--d': p.duration,
            '--delay': p.delay,
            '--sway': p.sway,
            '--rise': p.rise,
          } as React.CSSProperties;

          return <i key={p.id} className={classes || undefined} style={style} />;
        })}
      </div>
    </div>
  );
}
