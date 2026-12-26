'use client';

import React, { useCallback, useEffect, useState } from 'react';
import {
  codebaseApi,
  type ChatTurn,
  type CodebaseRepo,
  type ConversationSummary,
} from '@/lib/codebaseApi';

const STARTER_QUESTIONS = [
  'Give me an architectural overview of this repository and its entry points',
  'Trace the main API request execution flow end-to-end',
  'Which files interact with the database or external services?',
  'Are there any known security findings or risky patterns in this repo?',
];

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

interface ChatScreenProps {
  repo: CodebaseRepo;
  onInspectFile: (filePath: string, line?: number) => void;
  onSwitchToVoice: () => void;
}

export default function ChatScreen({ repo, onInspectFile, onSwitchToVoice }: ChatScreenProps) {
  const [pastOpen, setPastOpen] = useState(false);
  const [conversations, setConversations] = useState<ConversationSummary[]>([]);
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [turns, setTurns] = useState<ChatTurn[]>([]);
  const [draft, setDraft] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadConversations = useCallback(async () => {
    try {
      const res = await codebaseApi.listConversations(repo.repository_id);
      setConversations(res.data.conversations || []);
    } catch {
      setConversations([]);
    }
  }, [repo.repository_id]);

  useEffect(() => {
    setConversationId(null);
    setTurns([]);
    setError(null);
    loadConversations();
  }, [repo.repository_id, loadConversations]);

  const handleOpenConversation = async (convId: string) => {
    try {
      const res = await codebaseApi.getConversation(convId);
      setConversationId(convId);
      setTurns(res.data.conversation?.turns || []);
      setPastOpen(false);
    } catch {
      setError('Could not load conversation history.');
    }
  };

  const handleSend = async (e?: React.FormEvent, overrideText?: string) => {
    if (e) e.preventDefault();
    const message = (overrideText ?? draft).trim();
    if (!message || loading || repo.status !== 'ready') return;

    setDraft('');
    setError(null);
    setLoading(true);
    try {
      const res = await codebaseApi.chat({
        repository_id: repo.repository_id,
        message,
        conversation_id: conversationId,
      });
      const data = res.data;
      setConversationId(data.conversation_id);
      setTurns((prev) => [
        ...prev,
        {
          id: `turn-${Date.now()}`,
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          question: message,
          answer: data.answer,
          query_type: data.query_type,
          claims: data.claims || [],
          steps: data.steps || [],
          sources: data.sources || [],
        },
      ]);
      loadConversations();
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { detail?: string } } })?.response?.data?.detail ||
        (err instanceof Error ? err.message : 'Unable to retrieve codebase answer');
      setError(msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex flex-col gap-gutter-md">
      {/* Top Utility Strip */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setPastOpen((v) => !v)}
            aria-expanded={pastOpen}
            className="inline-flex items-center gap-2 px-3 py-1.5 rounded-DEFAULT bg-surface-container border border-outline text-on-surface-variant hover:text-on-surface hover:border-primary/50 font-label text-[12px]"
          >
            <span className="material-symbols-outlined text-[16px]">history</span>
            <span>Past conversations ({conversations.length})</span>
            <span className="material-symbols-outlined text-[16px]">
              {pastOpen ? 'expand_less' : 'expand_more'}
            </span>
          </button>

          {conversationId && (
            <button
              type="button"
              onClick={() => {
                setConversationId(null);
                setTurns([]);
              }}
              className="px-3 py-1.5 rounded-DEFAULT bg-surface-container border border-outline text-on-surface-variant hover:text-on-surface font-label text-[12px]"
            >
              New chat
            </button>
          )}
        </div>

        <span className="font-code text-[11px] text-on-surface-variant">
          Namespace: {repo.pinecone_namespace}
        </span>
      </div>

      {/* Past Conversations Panel */}
      {pastOpen && (
        <section className="rounded-lg bg-surface-container border border-outline p-3">
          {conversations.length === 0 ? (
            <p className="font-body text-[13px] text-on-surface-variant">No saved conversations for this repository yet.</p>
          ) : (
            <ul className="divide-y divide-outline-variant">
              {conversations.map((conv) => (
                <li key={conv.conversation_id} className="py-2 first:pt-0 last:pb-0">
                  <button
                    type="button"
                    onClick={() => handleOpenConversation(conv.conversation_id)}
                    className="w-full text-left flex items-center justify-between gap-3 px-2 py-1.5 rounded-DEFAULT hover:bg-surface-container-high"
                  >
                    <span className="font-body text-[13px] text-on-surface truncate">{conv.title}</span>
                    <span className="font-label text-[11px] text-on-surface-variant shrink-0 tabular-nums">
                      {conv.message_count} msgs
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      {/* Conversation List */}
      <section className="flex flex-col gap-gutter-lg">
        {turns.length === 0 && !loading && (
          <div className="rounded-lg bg-surface-container border border-outline p-8 text-center flex flex-col items-center gap-2">
            <span className="w-10 h-10 rounded-DEFAULT bg-surface-container-high border border-outline flex items-center justify-center text-accent">
              <span className="material-symbols-outlined text-[20px]">forum</span>
            </span>
            <h3 className="font-headline text-title-md text-on-surface">
              Ask anything about {repo.name}
            </h3>
            <p className="font-body text-body-md text-on-surface-variant max-w-md">
              Hybrid Graph RAG combines Pinecone semantic chunks, Neo4j structural relationships, and
              exact source files with line numbers.
            </p>
          </div>
        )}

        {turns.map((turn) => (
          <article key={turn.id} className="flex flex-col gap-3">
            <div className="flex justify-end">
              <div className="max-w-[88%] sm:max-w-[78%] rounded-lg bg-surface-container-high border border-outline px-4 py-3">
                <div className="flex items-center justify-between gap-3 mb-1">
                  <span className="font-label text-[11px] uppercase text-soft-accent">You</span>
                  <span className="font-label text-[11px] text-on-surface-variant tabular-nums">
                    {turn.timestamp}
                  </span>
                </div>
                <p className="font-body text-body-md text-on-surface">{turn.question}</p>
              </div>
            </div>

            <div className="rounded-lg bg-surface-container border border-outline p-4 flex flex-col gap-3.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="w-6 h-6 rounded-DEFAULT bg-surface-container-high border border-outline flex items-center justify-center text-accent">
                    <span className="material-symbols-outlined text-[15px]">hub</span>
                  </span>
                  <span className="font-label text-[11px] uppercase text-soft-accent">
                    Codebase Intelligence · {turn.query_type}
                  </span>
                </div>
                <span className="font-label text-[11px] text-on-surface-variant tabular-nums">
                  {turn.sources.length} sources
                </span>
              </div>

              <div className="font-body text-body-md text-on-surface leading-relaxed whitespace-pre-wrap">
                {turn.answer}
              </div>

              {turn.claims.length > 0 && (
                <div className="flex flex-wrap items-center gap-2">
                  {turn.claims.map((claim, i) => (
                    <div
                      key={`${claim.label}-${i}`}
                      className="inline-flex items-center gap-2 px-2.5 py-1 rounded-DEFAULT bg-surface border border-outline-variant max-w-full"
                    >
                      <span className="font-code text-[11px] text-on-surface-variant truncate">
                        {claim.label}
                      </span>
                      <ClaimBadge confidence={claim.confidence} />
                    </div>
                  ))}
                </div>
              )}

              {turn.steps.length > 0 && (
                <div className="rounded-DEFAULT bg-surface border border-outline-variant p-3">
                  <p className="font-label text-[11px] uppercase text-on-surface-variant mb-2">
                    Execution flow
                  </p>
                  <ol className="flex flex-col gap-2">
                    {turn.steps.map((item) => (
                      <li
                        key={`${item.step}-${item.symbol}`}
                        className="flex flex-col sm:flex-row sm:items-baseline gap-1.5 sm:gap-2.5 text-[13px]"
                      >
                        <div className="flex items-center gap-2 shrink-0">
                          <span className="w-5 h-5 rounded-full bg-surface-container-high border border-outline font-code text-[11px] text-soft-accent inline-flex items-center justify-center tabular-nums">
                            {item.step}
                          </span>
                          <span className="font-code text-[12px] text-on-surface">{item.symbol}</span>
                          <ClaimBadge confidence={item.confidence} />
                        </div>
                        <span className="font-body text-[13px] text-on-surface-variant sm:pl-1">
                          {item.detail}
                        </span>
                      </li>
                    ))}
                  </ol>
                </div>
              )}

              {turn.sources.length > 0 && (
                <div className="flex flex-col gap-1.5">
                  <span className="font-label text-[11px] uppercase text-on-surface-variant">
                    Source references
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {turn.sources.map((src) => (
                      <button
                        key={src.label}
                        type="button"
                        onClick={() => onInspectFile(src.file_path, src.start_line ?? undefined)}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-surface-container-high border border-outline text-soft-accent hover:border-primary font-code text-[11px]"
                      >
                        <span className="material-symbols-outlined text-[13px]">description</span>
                        <span>{src.label}</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </article>
        ))}

        {loading && (
          <div role="status" className="rounded-lg bg-surface-container border border-outline p-5 flex flex-col gap-3">
            <div className="flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-accent animate-pulse" />
              <span className="font-label text-[12px] text-soft-accent">
                Querying Pinecone namespace &amp; knowledge graph for {repo.name}…
              </span>
            </div>
            <div className="h-3.5 w-3/4 rounded-sm bg-surface-container-high animate-pulse" />
            <div className="h-3.5 w-full rounded-sm bg-surface-container-high animate-pulse" />
          </div>
        )}

        {error && (
          <div role="alert" className="rounded-lg bg-error-container border border-error/40 p-4 text-[13px] text-on-error-container">
            {error}
          </div>
        )}
      </section>

      {/* Starter questions */}
      <div className="flex flex-wrap gap-2">
        {STARTER_QUESTIONS.map((prompt) => (
          <button
            key={prompt}
            type="button"
            disabled={loading || repo.status !== 'ready'}
            onClick={() => handleSend(undefined, prompt)}
            className="px-3 py-1.5 rounded-full bg-surface-container border border-outline text-on-surface-variant hover:text-on-surface hover:border-primary/50 font-body text-[12px] text-left disabled:opacity-50"
          >
            {prompt}
          </button>
        ))}
      </div>

      {/* Chat Input */}
      <form
        onSubmit={handleSend}
        className="rounded-lg bg-surface-container border border-outline p-3 flex flex-col sm:flex-row sm:items-center gap-2.5"
      >
        <input
          type="text"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          disabled={loading || repo.status !== 'ready'}
          placeholder={
            repo.status === 'ready'
              ? `Ask a question about ${repo.name}…`
              : `Waiting for ${repo.name} to finish indexing…`
          }
          className="flex-1 min-w-0 h-10 px-3 rounded-DEFAULT bg-surface-container-high border border-outline text-on-surface placeholder:text-on-surface-variant font-body text-body-md focus:outline-none focus:border-primary"
        />
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onSwitchToVoice}
            className="h-10 px-3.5 rounded-DEFAULT bg-surface-container-high border border-outline text-on-surface hover:border-accent inline-flex items-center justify-center gap-1.5 font-label text-[12px]"
          >
            <span className="material-symbols-outlined text-[18px] text-accent">mic</span>
            <span>Voice</span>
          </button>
          <button
            type="submit"
            disabled={loading || !draft.trim() || repo.status !== 'ready'}
            className="dash-btn-primary h-10 px-4 rounded-DEFAULT inline-flex items-center justify-center gap-1.5 font-body text-label-lg disabled:opacity-50"
          >
            <span>Send</span>
            <span className="material-symbols-outlined text-[18px]">arrow_upward</span>
          </button>
        </div>
      </form>
    </div>
  );
}
