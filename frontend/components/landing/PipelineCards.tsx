'use client';

import { useEffect, useRef } from 'react';

export default function PipelineCards() {
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    const cards = Array.from(container.querySelectorAll<HTMLElement>('.feature-card'));
    if (!cards.length) return;
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
    if (reduce) return;

    let played = false;
    const observer = new IntersectionObserver(
      (entries) => {
        if (played) return;
        if (entries.some((entry) => entry.isIntersecting)) {
          played = true;
          observer.disconnect();
          cards.forEach((card, index) => {
            card.animate(
              [
                { opacity: 0, transform: 'translateY(40px)', filter: 'blur(6px)' },
                { opacity: 1, transform: 'translateY(0)', filter: 'blur(0px)' },
              ],
              {
                duration: 700,
                delay: index * 120,
                easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
                fill: 'both',
              }
            );
          });
        }
      },
      { threshold: 0.15 }
    );
    observer.observe(container);

    return () => {
      observer.disconnect();
    };
  }, []);

  return (
    <section id="product" aria-label="Autonomous Remediation Pipeline" className="w-full max-w-4xl mt-section text-left">
      <div ref={containerRef} id="pipeline-cards" className="grid grid-cols-1 md:grid-cols-3 gap-gutter-md">
        {/* Card 1: 8-STAGE PIPELINE */}
        <article
          data-component-id="card-elevated"
          data-component-type="card"
          data-component-variant="elevated"
          className="feature-card landing-card flex flex-col h-full rounded-xl border border-outline p-gutter-lg transition-all duration-surface-enter ease-surface-enter hover:-translate-y-0.5"
        >
          <div className="landing-card-icon-wrap w-11 h-11 rounded-md border border-outline flex items-center justify-center shrink-0">
            <span className="material-symbols-outlined text-[22px] landing-icon-light" aria-hidden="true">
              layers
            </span>
          </div>

          <span data-design-text-token="label-sm" className="font-label text-label-sm uppercase mt-gutter-md landing-card-label-pipeline">
            8-STAGE PIPELINE
          </span>

          <h2 data-design-text-token="title-md" className="font-title text-title-md text-on-surface mt-gutter-xs">
            Find to ship in 8 stages
          </h2>

          <ul className="flex flex-col gap-gutter-sm mt-gutter-md">
            <li className="flex items-center gap-gutter-sm">
              <span
                data-component-id="badge-dot"
                data-component-type="badge"
                data-component-variant="dot"
                role="status"
                aria-label="Step passed"
                className="inline-block w-2 h-2 rounded-full bg-success shrink-0"
              />
              <span data-design-text-token="body-md" className="font-body text-body-md text-on-surface">
                AST Syntax Tree Built
              </span>
            </li>
            <li className="flex items-center gap-gutter-sm">
              <span
                data-component-id="badge-dot"
                data-component-type="badge"
                data-component-variant="dot"
                role="status"
                aria-label="Step passed"
                className="inline-block w-2 h-2 rounded-full bg-success shrink-0"
              />
              <span data-design-text-token="body-md" className="font-body text-body-md text-on-surface">
                Semgrep SAST Executed
              </span>
            </li>
            <li className="flex items-center gap-gutter-sm">
              <span
                data-component-id="badge-dot-error"
                data-component-type="badge"
                data-component-variant="error"
                role="status"
                aria-label="Vulnerability caught"
                className="inline-block w-2 h-2 rounded-full bg-error shrink-0"
              />
              <span data-design-text-token="body-md" className="font-body text-body-md landing-card-flaw-item">
                CWE-89 Flaw Caught
              </span>
            </li>
          </ul>
        </article>

        {/* Card 2: DISCOVERED FLAW */}
        <article
          data-component-id="card-elevated"
          data-component-type="card"
          data-component-variant="elevated"
          className="feature-card landing-card flex flex-col h-full rounded-xl border border-outline p-gutter-lg transition-all duration-surface-enter ease-surface-enter hover:-translate-y-0.5"
        >
          <div className="landing-card-icon-wrap w-11 h-11 rounded-md border border-outline flex items-center justify-center shrink-0">
            <span className="material-symbols-outlined text-[22px] landing-icon-light" aria-hidden="true">
              bug_report
            </span>
          </div>

          <span data-design-text-token="label-sm" className="font-label text-label-sm uppercase mt-gutter-md landing-card-label-flaw">
            DISCOVERED FLAW
          </span>

          <h2 data-design-text-token="title-md" className="font-title text-title-md text-on-surface mt-gutter-xs">
            SQL Injection in Controller
          </h2>

          <p data-design-text-token="body-md" className="font-body text-body-md text-on-surface-variant mt-gutter-xs">
            Raw string template in db.query
          </p>

          <div className="rounded-sm border border-error/25 p-gutter-sm mt-auto pt-gutter-sm bg-error-container">
            <code data-design-text-token="code-sm" className="font-code text-code-sm text-on-error-container block">
              {`- const q = 'SELECT * WHERE id = '\${userId}''`}
            </code>
          </div>
        </article>

        {/* Card 3: SYNTHESIZED PATCH */}
        <article
          data-component-id="card-elevated"
          data-component-type="card"
          data-component-variant="elevated"
          className="feature-card landing-card flex flex-col h-full rounded-xl border border-outline p-gutter-lg transition-all duration-surface-enter ease-surface-enter hover:-translate-y-0.5"
        >
          <div className="landing-card-icon-wrap w-11 h-11 rounded-md border border-outline flex items-center justify-center shrink-0">
            <span className="material-symbols-outlined text-[22px] landing-icon-light" aria-hidden="true">
              verified_user
            </span>
          </div>

          <span data-design-text-token="label-sm" className="font-label text-label-sm uppercase mt-gutter-md landing-card-label-patch">
            SYNTHESIZED PATCH
          </span>

          <h2 data-design-text-token="title-md" className="font-title text-title-md text-on-surface mt-gutter-xs">
            Parameterized Query
          </h2>

          <p data-design-text-token="body-md" className="font-body text-body-md text-on-surface-variant mt-gutter-xs">
            0 Regressions Certified
          </p>

          <div className="rounded-sm border border-success/25 p-gutter-sm mt-auto pt-gutter-sm bg-success-container">
            <code data-design-text-token="code-sm" className="font-code text-code-sm text-on-success-container block">
              {`+ const q = 'SELECT * WHERE id = $1'`}
            </code>
          </div>
        </article>
      </div>
    </section>
  );
}
