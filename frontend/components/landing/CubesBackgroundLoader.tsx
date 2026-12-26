'use client';

import dynamic from 'next/dynamic';

const CubesBackground = dynamic(() => import('./CubesBackground'), {
  ssr: false,
});

export default function CubesBackgroundLoader() {
  return (
    <>
      <CubesBackground />
      <div aria-hidden="true" className="landing-vignette pointer-events-none absolute inset-0 z-[1]" />
    </>
  );
}
