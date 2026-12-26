import React from 'react';

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger' | 'gradient';
  size?: 'sm' | 'md' | 'lg';
}

export default function Button({
  variant = 'primary',
  size = 'md',
  children,
  className = '',
  style,
  ...props
}: ButtonProps) {
  const base =
    variant === 'primary' || variant === 'gradient'
      ? 'dash-btn-primary inline-flex items-center justify-center gap-1.5 rounded-DEFAULT font-body font-semibold cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary'
      : variant === 'danger'
        ? 'inline-flex items-center justify-center gap-1.5 rounded-DEFAULT border border-error/30 bg-error-container text-on-error-container hover:border-error font-body font-semibold cursor-pointer transition-colors duration-state-change ease-state-change focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary'
        : 'inline-flex items-center justify-center gap-1.5 rounded-DEFAULT border border-outline bg-surface-container-high text-on-surface-variant hover:text-on-surface hover:border-accent font-body font-semibold cursor-pointer transition-colors duration-state-change ease-state-change focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary';

  const sizeClass =
    size === 'sm' ? 'h-8 text-label-md px-3' :
    size === 'lg' ? 'h-10 text-label-lg px-5' :
    'h-9 text-label-md px-4';

  return (
    <button
      className={`${base} ${sizeClass} ${className}`}
      style={style}
      {...props}
    >
      {children}
    </button>
  );
}
