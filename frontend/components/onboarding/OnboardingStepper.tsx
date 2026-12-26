import React from 'react';

export type OnboardingStep = 1 | 2 | 3;

interface OnboardingStepperProps {
  step: OnboardingStep;
}

const STEPS: { number: OnboardingStep; label: string }[] = [
  { number: 1, label: 'GitHub' },
  { number: 2, label: 'Jira' },
  { number: 3, label: 'Ready' },
];

export default function OnboardingStepper({ step }: OnboardingStepperProps) {
  return (
    <nav aria-label="Onboarding steps" className="mb-5">
      <ol className="onboarding-stepper flex items-center justify-between gap-2 sm:gap-3 px-3 py-2 rounded-full">
        {STEPS.map((item, idx) => {
          const isCurrent = step === item.number;
          const isCompleted = step > item.number;
          const showCheck = isCompleted || (item.number === 3 && isCurrent);
          const connectorDone = step > item.number;

          return (
            <React.Fragment key={item.number}>
              <li
                className="flex items-center gap-2 shrink-0"
                aria-current={isCurrent ? 'step' : undefined}
              >
                <span
                  className={`inline-flex items-center justify-center w-7 h-7 rounded-full font-label text-label-sm ${
                    isCurrent
                      ? 'onboarding-step-circle-active font-medium'
                      : isCompleted
                      ? 'onboarding-step-circle-done'
                      : 'onboarding-step-circle-upcoming'
                  }`}
                >
                  {showCheck ? (
                    <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                      check
                    </span>
                  ) : (
                    item.number
                  )}
                </span>
                <span
                  data-design-text-token="label-md"
                  className={`font-label text-label-md ${
                    isCurrent
                      ? 'font-medium text-on-surface'
                      : isCompleted
                      ? 'onboarding-step-label-done'
                      : 'text-on-surface-variant'
                  }`}
                >
                  {item.label}
                </span>
              </li>

              {idx < STEPS.length - 1 && (
                <li
                  aria-hidden="true"
                  className={`flex-1 h-px ${
                    connectorDone ? 'onboarding-connector-done' : 'onboarding-connector-idle'
                  }`}
                />
              )}
            </React.Fragment>
          );
        })}
      </ol>
    </nav>
  );
}
