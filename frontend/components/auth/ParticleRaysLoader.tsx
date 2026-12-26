'use client';

import dynamic from 'next/dynamic';

const ParticleRays = dynamic(() => import('./ParticleRays'), {
  ssr: false,
});

interface ParticleRaysLoaderProps {
  interactive?: boolean;
}

export default function ParticleRaysLoader({ interactive = true }: ParticleRaysLoaderProps) {
  return (
    <>
      <ParticleRays interactive={interactive} />
      <div aria-hidden="true" className="auth-overlay pointer-events-none absolute inset-0 z-[1]" />
    </>
  );
}
