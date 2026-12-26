interface SuccessBannerProps {
  message: string;
  tone?: 'success' | 'error';
  className?: string;
}

export default function SuccessBanner({
  message,
  tone = 'success',
  className = 'mb-5',
}: SuccessBannerProps) {
  const isError = tone === 'error';

  return (
    <div
      role={isError ? 'alert' : 'status'}
      className={`flex items-center gap-2.5 px-3.5 py-2.5 rounded-DEFAULT ${
        isError
          ? 'onboarding-banner-error text-error'
          : 'onboarding-banner-success text-success'
      } ${className}`.trim()}
    >
      <span className="material-symbols-outlined text-[18px] shrink-0" aria-hidden="true">
        {isError ? 'error' : 'check_circle'}
      </span>
      <span data-design-text-token="body-md" className="font-body text-body-md">
        {message}
      </span>
    </div>
  );
}
