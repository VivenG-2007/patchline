import React from 'react';

interface OnboardingCardProps {
  ariaLabelledBy?: string;
  children: React.ReactNode;
  className?: string;
}

export default function OnboardingCard({
  ariaLabelledBy,
  children,
  className = '',
}: OnboardingCardProps) {
  return (
    <section
      aria-labelledby={ariaLabelledBy}
      className={`auth-card backdrop-blur-md w-full min-h-[340px] flex flex-col justify-center rounded-lg p-7 sm:p-8 transition-all duration-surface-enter ease-surface-enter hover:border-primary/50 ${className}`.trim()}
    >
      {children}
    </section>
  );
}
