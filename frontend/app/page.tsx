import CubesBackgroundLoader from '@/components/landing/CubesBackgroundLoader';
import Navbar from '@/components/landing/Navbar';
import Hero from '@/components/landing/Hero';

export default function LandingPage() {
  return (
    <div className="landing-theme relative min-h-screen overflow-hidden bg-surface text-on-surface font-body antialiased flex flex-col">
      <CubesBackgroundLoader />
      <Navbar />
      <Hero />
    </div>
  );
}
