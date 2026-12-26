'use client';

import React, { useState } from 'react';
import {
  PLACEHOLDER_CHAT_EXCHANGES,
  PLACEHOLDER_PAST_CONVERSATIONS,
  PLACEHOLDER_STARTER_QUESTIONS,
  type ChatExchange,
} from './mockData';

type ChatViewState = 'ready' | 'loading' | 'empty' | 'error';

function ClaimBadge({ confidence }: { confidence: 'confirmed' | 'inferred' }) {
  if (confidence === 'confirmed') {
    return (
      <span className="pill-verified inline-flex items-center gap-1 px-2 py-0.5 rounded-full border font-label text-[11px] leading-4 shrink-0">
        <span className="w-1.5 h-1.5 rounded-full bg-success" aria-hidden="true" />
        Confirmed
      </span>
    );
  }
  return (
    <span className="pill-waiting inline-flex items-center gap-1 px-2 py-0.5 rounded-full border font-label text-[11px] leading-4 shrink-0">
      <span className="w-1.5 h-1.5 rounded-full dot-waiting" aria-hidden="true" />
      Inferred
    </span>
  );
}

function ExchangeBlock({ exchange }: { exchange: ChatExchange }) {
  return (
    <article className="flex flex-col gap-3">
      {/* User Message */}
      <div className="flex justify-end">
        <div className="max-w-[88%] sm:max-w-[78%] rounded-lg bg-surface-container-high border border-outline px-4 py-3">
          <div className="flex items-center justify-between gap-3 mb-1">
            <span className="font-label text-[11px] uppercase text-soft-accent">You</span>
            <span className="font-label text-[11px] text-on-surface-variant tabular-nums">
              {exchange.timestamp}
            </span>
          </div>
          <p className="font-body text-body-md text-on-surface">{exchange.question}</p>
        </div>
      </div>

      {/* AI Response */}
      <div className="rounded-lg bg-surface-container border border-outline p-4 flex flex-col gap-3.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="w-6 h-6 rounded-DEFAULT bg-surface-container-high border border-outline flex items-center justify-center text-accent">
              <span className="material-symbols-outlined text-[15px]" aria-hidden="true">
                hub
              </span>
            </span>
            <span className="font-label text-[11px] uppercase text-soft-accent">
              Codebase Intelligence
            </span>
          </div>
          <span className="font-label text-[11px] text-on-surface-variant tabular-nums">
            {exchange.sources.length} sources
          </span>
        </div>

        <p className="font-body text-body-md text-on-surface leading-relaxed">
          {exchange.summary}
        </p>

        {/* Relationship Claims */}
        <div className="flex flex-wrap items-center gap-2">
          {exchange.claims.map((claim) => (
            <div
              key={claim.label}
              className="inline-flex items-center gap-2 px-2.5 py-1 rounded-DEFAULT bg-surface border border-outline-variant max-w-full"
            >
              <span className="font-code text-[11px] text-on-surface-variant truncate">
                {claim.label}
              </span>
              <ClaimBadge confidence={claim.confidence} />
            </div>
          ))}
        </div>

        {/* Call Flow Step List */}
        <div className="rounded-DEFAULT bg-surface border border-outline-variant p-3">
          <p className="font-label text-[11px] uppercase text-on-surface-variant mb-2">
            Call flow
          </p>
          <ol className="flex flex-col gap-2">
            {exchange.steps.map((item) => (
              <li
                key={item.step}
                className="flex flex-col sm:flex-row sm:items-baseline gap-1.5 sm:gap-2.5 text-[13px]"
              >
                <div className="flex items-center gap-2 shrink-0">
                  <span className="w-5 h-5 rounded-full bg-surface-container-high border border-outline font-code text-[11px] text-soft-accent inline-flex items-center justify-center tabular-nums">
                    {item.step}
                  </span>
                  <span className="font-code text-[12px] text-on-surface">
                    {item.symbol}
                  </span>
                  <ClaimBadge confidence={item.confidence} />
                </div>
                <span className="font-body text-[13px] text-on-surface-variant sm:pl-1">
                  {item.detail}
                </span>
              </li>
            ))}
          </ol>
        </div>

        {/* Source Reference Chips */}
        <div className="flex flex-col gap-1.5">
          <span className="font-label text-[11px] uppercase text-on-surface-variant">
            Source references
          </span>
          <div className="flex flex-wrap gap-1.5">
            {exchange.sources.map((ref) => (
              <button
                key={ref}
                type="button"
                title={`Inspect ${ref}`}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-surface-container-high border border-outline text-soft-accent hover:border-primary font-code text-[11px] leading-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              >
                <span className="material-symbols-outlined text-[13px]" aria-hidden="true">
                  description
                </span>
                <span>{ref}</span>
              </button>
            ))}
          </div>
        </div>
      </div>
    </article>
  );
}

export default function ChatScreen({ repoName }: { repoName: string }) {
  const [pastOpen, setPastOpen] = useState(false);
  const [viewState, setViewState] = useState<ChatViewState>('ready');
  const [draft, setDraft] = useState('');

  return (
    <div className="flex flex-col gap-gutter-md">
      {/* Top Utility Strip: Past Conversations (collapsed) + Visual State Preview */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setPastOpen((v) => !v)}
            aria-expanded={pastOpen}
            aria-controls="past-conversations-panel"
            className="inline-flex items-center gap-2 px-3 py-1.5 rounded-DEFAULT bg-surface-container border border-outline text-on-surface-variant hover:text-on-surface hover:border-primary/50 font-label text-[12px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          >
            <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
              history
            </span>
            <span>Past conversations ({PLACEHOLDER_PAST_CONVERSATIONS.length})</span>
            <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
              {pastOpen ? 'expand_less' : 'expand_more'}
            </span>
          </button>
        </div>

        {/* Visual state switcher (UI-only preview of Ready / Loading / Empty / Error) */}
        <div
          role="group"
          aria-label="Preview chat state"
          className="inline-flex items-center gap-1 p-1 rounded-DEFAULT bg-surface-container border border-outline self-start sm:self-auto"
        >
          {(
            [
              { id: 'ready', label: 'Ready' },
              { id: 'loading', label: 'Loading' },
              { id: 'empty', label: 'Empty' },
              { id: 'error', label: 'Error' },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setViewState(item.id)}
              aria-pressed={viewState === item.id}
              className={`px-2 py-0.5 rounded-sm font-label text-[11px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ${
                viewState === item.id
                  ? 'bg-surface-container-high text-on-surface border border-primary'
                  : 'text-on-surface-variant hover:text-on-surface border border-transparent'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      {/* Collapsed Past Conversations Panel */}
      {pastOpen && (
        <section
          id="past-conversations-panel"
          aria-label="Past conversations"
          className="rounded-lg bg-surface-container border border-outline p-3"
        >
          <ul className="divide-y divide-outline-variant">
            {PLACEHOLDER_PAST_CONVERSATIONS.map((conv) => (
              <li key={conv.id} className="py-2 first:pt-0 last:pb-0">
                <button
                  type="button"
                  className="w-full text-left flex items-center justify-between gap-3 px-2 py-1.5 rounded-DEFAULT hover:bg-surface-container-high focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                >
                  <span className="font-body text-[13px] text-on-surface truncate">
                    {conv.title}
                  </span>
                  <span className="font-label text-[11px] text-on-surface-variant shrink-0 tabular-nums">
                    {conv.messageCount} msgs · {conv.updatedAt}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* Main Conversation List */}
      <section
        data-slot="chat-list"
        aria-label="Conversation messages"
        className="flex flex-col gap-gutter-lg"
      >
        {viewState === 'ready' &&
          PLACEHOLDER_CHAT_EXCHANGES.map((exchange) => (
            <ExchangeBlock key={exchange.id} exchange={exchange} />
          ))}

        {viewState === 'loading' && (
          <div
            role="status"
            aria-label="Loading conversation response"
            className="rounded-lg bg-surface-container border border-outline p-5 flex flex-col gap-3"
          >
            <div className="flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-accent" aria-hidden="true" />
              <span className="font-label text-[12px] text-soft-accent">
                Querying symbol graph &amp; indexed chunks for {repoName}…
              </span>
            </div>
            <div className="h-3.5 w-3/4 rounded-sm bg-surface-container-high" />
            <div className="h-3.5 w-full rounded-sm bg-surface-container-high" />
            <div className="h-3.5 w-2/3 rounded-sm bg-surface-container-high" />
            <div className="flex gap-2 pt-1">
              <div className="h-6 w-36 rounded-full bg-surface-container-high border border-outline" />
              <div className="h-6 w-40 rounded-full bg-surface-container-high border border-outline" />
            </div>
          </div>
        )}

        {viewState === 'empty' && (
          <div className="rounded-lg bg-surface-container border border-outline p-8 text-center flex flex-col items-center gap-2">
            <span className="w-10 h-10 rounded-DEFAULT bg-surface-container-high border border-outline flex items-center justify-center text-accent">
              <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                forum
              </span>
            </span>
            <h3 className="font-headline text-title-md text-on-surface">
              Ask anything about {repoName}
            </h3>
            <p className="font-body text-body-md text-on-surface-variant max-w-md">
              Answers cite exact file paths, line ranges, and distinguish AST-confirmed
              relationships from inferred runtime paths.
            </p>
          </div>
        )}

        {viewState === 'error' && (
          <div
            role="alert"
            className="rounded-lg bg-error-container border border-error/40 p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3"
          >
            <div className="flex items-start gap-2.5">
              <span
                className="material-symbols-outlined text-[18px] text-on-error-container mt-0.5 shrink-0"
                aria-hidden="true"
              >
                error
              </span>
              <div>
                <p className="font-body text-label-lg text-on-error-container">
                  Unable to retrieve codebase answer
                </p>
                <p className="font-body text-[13px] text-on-surface-variant">
                  The static retrieval preview encountered a simulated timeout while resolving
                  symbol references.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setViewState('ready')}
              className="h-8 px-3 rounded-DEFAULT bg-surface-container-high border border-outline text-on-surface font-label text-[12px] shrink-0 self-start sm:self-auto focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            >
              Retry
            </button>
          </div>
        )}
      </section>

      {/* Starter Question Chips */}
      <div className="flex flex-col gap-2">
        <span className="font-label text-[11px] uppercase text-on-surface-variant">
          Starter questions
        </span>
        <div className="flex flex-wrap gap-2">
          {PLACEHOLDER_STARTER_QUESTIONS.map((prompt) => (
            <button
              key={prompt}
              type="button"
              onClick={() => setDraft(prompt)}
              className="px-3 py-1.5 rounded-full bg-surface-container border border-outline text-on-surface-variant hover:text-on-surface hover:border-primary/50 font-body text-[13px] text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            >
              {prompt}
            </button>
          ))}
        </div>
      </div>

      {/* Chat Input Bar */}
      <form
        data-slot="chat-input"
        onSubmit={(e) => e.preventDefault()}
        className="rounded-lg bg-surface-container border border-outline p-3 flex flex-col sm:flex-row sm:items-center gap-2.5"
      >
        <label htmlFor="codebase-chat-input" className="sr-only">
          Ask a question about {repoName}
        </label>
        <input
          id="codebase-chat-input"
          type="text"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          placeholder={`Ask a question about ${repoName}…`}
          className="flex-1 min-w-0 h-10 px-3 rounded-DEFAULT bg-surface-container-high border border-outline text-on-surface placeholder:text-on-surface-variant font-body text-body-md focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/30"
        />
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            aria-label="Switch to Voice session"
            className="h-10 px-3.5 rounded-DEFAULT bg-surface-container-high border border-outline text-on-surface hover:border-accent inline-flex items-center justify-center gap-1.5 font-label text-[12px] flex-1 sm:flex-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          >
            <span className="material-symbols-outlined text-[18px] text-accent" aria-hidden="true">
              mic
            </span>
            <span>Voice</span>
          </button>
          <button
            type="submit"
            className="dash-btn-primary h-10 px-4 rounded-DEFAULT inline-flex items-center justify-center gap-1.5 font-body text-label-lg flex-1 sm:flex-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          >
            <span>Send</span>
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              arrow_upward
            </span>
          </button>
        </div>
      </form>
    </div>
  );
}
