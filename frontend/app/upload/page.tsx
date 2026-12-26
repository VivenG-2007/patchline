'use client';

import React, { useEffect, useRef, useState } from 'react';
import ProtectedShell from '@/components/ProtectedShell';
import { aiApi, filesApi } from '@/lib/api';

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

interface ChatReplyViewProps {
  lastPrompt: string | null;
  reply: string | null;
  chatting: boolean;
}

const ChatReplyView = React.memo(function ChatReplyView({
  lastPrompt,
  reply,
  chatting,
}: ChatReplyViewProps) {
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const pinnedRef = useRef(true);

  const handleScroll = () => {
    const el = scrollRef.current;
    if (!el) return;
    pinnedRef.current = el.scrollHeight - el.scrollTop - el.clientHeight <= 24;
  };

  useEffect(() => {
    const el = scrollRef.current;
    if (!el || !pinnedRef.current) return;
    el.scrollTop = el.scrollHeight;
  }, [lastPrompt, reply, chatting]);

  if (!lastPrompt && !reply && !chatting) return null;

  return (
    <div
      ref={scrollRef}
      onScroll={handleScroll}
      role="status"
      aria-live="polite"
      className="max-h-[320px] overflow-y-auto flex flex-col gap-3 pr-1"
    >
      {lastPrompt && (
        <div className="self-end max-w-[92%] bg-surface-container-high border border-outline rounded-DEFAULT px-3.5 py-2.5 font-code text-code-sm text-on-surface whitespace-pre-wrap break-words">
          {lastPrompt}
        </div>
      )}

      {chatting && (
        <div className="bg-surface border border-outline rounded-DEFAULT px-3.5 py-3 flex items-center gap-gutter-sm font-code text-code-sm text-on-surface-variant">
          <span
            className="material-symbols-outlined text-body-md text-accent shrink-0 motion-safe:animate-spin"
            aria-hidden="true"
          >
            progress_activity
          </span>
          <span>Reasoning…</span>
        </div>
      )}

      {reply && !chatting && (
        <div className="bg-surface border border-outline rounded-DEFAULT p-3.5 flex items-start gap-gutter-sm animate-fade-rise-in">
          <span
            className="material-symbols-outlined text-body-md text-accent shrink-0 mt-0.5"
            aria-hidden="true"
          >
            auto_awesome
          </span>
          <div className="font-code text-code-sm text-on-surface leading-relaxed whitespace-pre-wrap break-words min-w-0 flex-1">
            {reply}
          </div>
        </div>
      )}
    </div>
  );
});

export default function UploadPage() {
  const [prompt, setPrompt] = useState('');
  const [lastPrompt, setLastPrompt] = useState<string | null>(null);
  const [reply, setReply] = useState<string | null>(null);
  const [chatting, setChatting] = useState(false);
  const [chatError, setChatError] = useState<string | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [lastUpload, setLastUpload] = useState<{ originalName: string; sizeBytes: number } | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);

  const handlePromptChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    setPrompt(e.target.value);
    const el = textareaRef.current;
    if (el) {
      el.style.height = 'auto';
      el.style.height = `${Math.min(240, Math.max(120, el.scrollHeight))}px`;
    }
  };

  const submitQuery = async (queryText: string) => {
    const trimmed = queryText.trim();
    if (!trimmed) return;
    setChatting(true);
    setChatError(null);
    setReply(null);
    setLastPrompt(trimmed);
    try {
      const { data } = await aiApi.chat({ messages: [{ role: 'user', content: trimmed }] });
      setReply(data.content);
    } catch (err: any) {
      setChatError(
        err?.response?.data?.error?.message ||
          'AI request failed — check that ai-storage-service is running and reachable from main-service.'
      );
    } finally {
      setChatting(false);
    }
  };

  const onChat = async (e: React.FormEvent) => {
    e.preventDefault();
    await submitQuery(prompt);
  };

  const handleFilePick = (file: File | null) => {
    setSelectedFile(file);
    setUploadError(null);
    setLastUpload(null);
  };

  const handleFileInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0] ?? null;
    handleFilePick(file);
  };

  const handleClearFile = () => {
    setSelectedFile(null);
    setUploadError(null);
    if (fileInput.current) fileInput.current.value = '';
  };

  const handleDragOver = (e: React.DragEvent<HTMLLabelElement>) => {
    e.preventDefault();
    if (!isDragging) setIsDragging(true);
  };

  const handleDragLeave = (e: React.DragEvent<HTMLLabelElement>) => {
    e.preventDefault();
    setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent<HTMLLabelElement>) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0] ?? null;
    if (file) handleFilePick(file);
  };

  const onUpload = async () => {
    const file = selectedFile || fileInput.current?.files?.[0];
    if (!file) return;
    setUploading(true);
    setUploadError(null);
    try {
      const { data } = await filesApi.upload(file);
      setLastUpload({ originalName: data.file.originalName, sizeBytes: data.file.sizeBytes });
    } catch (err: any) {
      setUploadError(
        err?.response?.data?.error?.message ||
          'Upload failed — check that AZURE_STORAGE_CONNECTION_STRING is set on ai-storage-service.'
      );
    } finally {
      setUploading(false);
    }
  };

  return (
    <ProtectedShell>
      <div className="w-full max-w-[1000px] mx-auto flex flex-col gap-gutter-lg">
        {/* Header */}
        <header className="flex flex-col gap-gutter-sm pb-gutter-lg border-b border-outline">
          <span className="font-label text-label-sm uppercase tracking-wider text-soft-accent">
            AI-STORAGE-SERVICE · AZURE BLOB STORAGE
          </span>
          <h1 className="font-headline text-headline-lg-mobile sm:text-headline-lg text-on-surface">
            AI Intelligence &amp; Artifact Storage
          </h1>
          <p className="font-body text-body-md text-on-surface-variant max-w-2xl text-pretty">
            Interact directly with the RAG reasoning engine and store security compliance artifacts in Azure Blob Storage.
          </p>
        </header>

        {/* Two Equal Cards (Chat first on mobile/tablet, side-by-side on desktop) */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-gutter-lg items-stretch">
          {/* Card A: AI Chat */}
          <section
            aria-labelledby="chat-card-title"
            className="bg-surface-container border border-outline rounded-lg p-gutter-lg flex flex-col gap-gutter-md"
          >
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-DEFAULT bg-surface-container-high border border-outline text-accent flex items-center justify-center shrink-0">
                <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                  auto_awesome
                </span>
              </div>
              <div className="min-w-0">
                <div className="font-label text-label-sm uppercase tracking-wider text-on-surface-variant">
                  SECURITY ASSISTANT
                </div>
                <h2 id="chat-card-title" className="font-body text-title-md font-semibold text-on-surface">
                  Chat with AI Engine
                </h2>
              </div>
            </div>

            <ChatReplyView lastPrompt={lastPrompt} reply={reply} chatting={chatting} />

            {chatError && (
              <div
                role="alert"
                className="flex flex-wrap items-center justify-between gap-gutter-sm px-gutter-md py-3 rounded-DEFAULT bg-error-container border border-error/30 text-on-error-container"
              >
                <div className="flex items-start gap-gutter-sm min-w-0 flex-1">
                  <span className="material-symbols-outlined text-body-md text-error shrink-0 mt-0.5" aria-hidden="true">
                    error
                  </span>
                  <p className="font-body text-body-md break-words">{chatError}</p>
                </div>
                {lastPrompt && (
                  <button
                    type="button"
                    onClick={() => submitQuery(lastPrompt)}
                    disabled={chatting}
                    className="inline-flex items-center justify-center h-8 px-3 rounded-DEFAULT bg-surface-container-high border border-outline font-body text-label-md text-on-surface hover:border-accent transition-colors duration-state-change ease-state-change focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary shrink-0"
                  >
                    Retry
                  </button>
                )}
              </div>
            )}

            <form onSubmit={onChat} className="flex flex-col flex-1 gap-gutter-md">
              <div className="flex-1 flex flex-col">
                <label htmlFor="ai-query-input" className="sr-only">
                  Ask the AI engine
                </label>
                <textarea
                  ref={textareaRef}
                  id="ai-query-input"
                  value={prompt}
                  onChange={handlePromptChange}
                  rows={4}
                  disabled={chatting}
                  placeholder="Ask the configured AI engine about CVE remediation, AST rules, or architecture…"
                  className="w-full min-h-[120px] max-h-[240px] bg-surface-container-high border border-outline focus:border-primary rounded-DEFAULT px-3.5 py-2.5 font-code text-code-sm text-on-surface placeholder:text-on-surface-variant outline-none resize-none transition-colors duration-150 disabled:opacity-60 focus-visible:ring-2 focus-visible:ring-primary"
                />
              </div>

              <div className="mt-auto">
                <button
                  type="submit"
                  disabled={chatting || !prompt.trim()}
                  className="dash-btn-primary h-10 px-gutter-md rounded-DEFAULT inline-flex items-center justify-center gap-gutter-xs font-body text-label-lg disabled:opacity-60 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-surface-container"
                >
                  {chatting ? (
                    <>
                      <span
                        className="material-symbols-outlined text-body-md motion-safe:animate-spin"
                        aria-hidden="true"
                      >
                        progress_activity
                      </span>
                      <span>Reasoning…</span>
                    </>
                  ) : (
                    <span>Send Query</span>
                  )}
                </button>
              </div>
            </form>
          </section>

          {/* Card B: Artifact Upload */}
          <section
            aria-labelledby="upload-card-title"
            className="bg-surface-container border border-outline rounded-lg p-gutter-lg flex flex-col gap-gutter-md"
          >
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-DEFAULT bg-surface-container-high border border-outline text-accent flex items-center justify-center shrink-0">
                <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                  upload_file
                </span>
              </div>
              <div className="min-w-0">
                <div className="font-label text-label-sm uppercase tracking-wider text-on-surface-variant">
                  BLOB STORE
                </div>
                <h2 id="upload-card-title" className="font-body text-title-md font-semibold text-on-surface">
                  Upload Artifact
                </h2>
              </div>
            </div>

            <div className="flex-1 flex flex-col gap-gutter-md">
              <label
                htmlFor="artifact-file-input"
                onDragOver={handleDragOver}
                onDragLeave={handleDragLeave}
                onDrop={handleDrop}
                className={`min-h-[140px] rounded-md border border-dashed p-6 flex flex-col items-center justify-center text-center gap-2 cursor-pointer transition-colors duration-150 focus-within:ring-2 focus-within:ring-primary ${
                  isDragging
                    ? 'border-primary bg-primary/8'
                    : 'border-outline bg-surface-container-high/50 hover:border-primary/60'
                }`}
              >
                <input
                  ref={fileInput}
                  id="artifact-file-input"
                  type="file"
                  onChange={handleFileInputChange}
                  disabled={uploading}
                  className="sr-only"
                />

                {selectedFile ? (
                  <div className="w-full flex items-center justify-between gap-3 bg-surface-container border border-outline rounded-DEFAULT px-3.5 py-2.5 text-left">
                    <div className="flex items-center gap-2.5 min-w-0 flex-1">
                      <span
                        className="material-symbols-outlined text-title-md text-accent shrink-0"
                        aria-hidden="true"
                      >
                        description
                      </span>
                      <div className="min-w-0 flex-1">
                        <div
                          className="font-body text-label-lg text-on-surface truncate"
                          title={selectedFile.name}
                        >
                          {selectedFile.name}
                        </div>
                        <div className="font-code text-code-sm text-on-surface-variant tabular-nums">
                          {formatBytes(selectedFile.size)}
                        </div>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        handleClearFile();
                      }}
                      disabled={uploading}
                      aria-label="Remove selected file"
                      className="w-8 h-8 rounded-DEFAULT text-on-surface-variant hover:text-on-surface hover:bg-surface-container-high flex items-center justify-center shrink-0 transition-colors duration-state-change ease-state-change focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                    >
                      <span className="material-symbols-outlined text-body-md" aria-hidden="true">
                        close
                      </span>
                    </button>
                  </div>
                ) : (
                  <>
                    <span
                      className={`material-symbols-outlined text-headline-lg-mobile transition-colors duration-150 ${
                        isDragging ? 'text-primary' : 'text-on-surface-variant'
                      }`}
                      aria-hidden="true"
                    >
                      cloud_upload
                    </span>
                    <span className="font-code text-code-sm text-on-surface-variant">
                      {isDragging ? 'Drop to upload' : 'Choose a report or SBOM to store in Azure Blob'}
                    </span>
                  </>
                )}
              </label>

              {uploadError && (
                <div
                  role="alert"
                  className="flex flex-wrap items-center justify-between gap-gutter-sm px-gutter-md py-3 rounded-DEFAULT bg-error-container border border-error/30 text-on-error-container"
                >
                  <div className="flex items-start gap-gutter-sm min-w-0 flex-1">
                    <span className="material-symbols-outlined text-body-md text-error shrink-0 mt-0.5" aria-hidden="true">
                      error
                    </span>
                    <p className="font-body text-body-md break-words">{uploadError}</p>
                  </div>
                  {selectedFile && (
                    <button
                      type="button"
                      onClick={onUpload}
                      disabled={uploading}
                      className="inline-flex items-center justify-center h-8 px-3 rounded-DEFAULT bg-surface-container-high border border-outline font-body text-label-md text-on-surface hover:border-accent transition-colors duration-state-change ease-state-change focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary shrink-0"
                    >
                      Retry
                    </button>
                  )}
                </div>
              )}

              {lastUpload && (
                <div
                  role="status"
                  className="flex items-center gap-gutter-sm px-gutter-md py-3 rounded-DEFAULT bg-success-container border border-success/30 text-on-success-container font-code text-code-sm animate-fade-rise-in"
                >
                  <span className="material-symbols-outlined text-body-md text-success shrink-0" aria-hidden="true">
                    check_circle
                  </span>
                  <span className="break-words tabular-nums">
                    Stored {lastUpload.originalName} ({(lastUpload.sizeBytes / 1024).toFixed(1)} KB)
                  </span>
                </div>
              )}

              <div className="mt-auto">
                <button
                  type="button"
                  onClick={onUpload}
                  disabled={!selectedFile || uploading}
                  className="dash-btn-primary w-full h-10 px-gutter-md rounded-DEFAULT inline-flex items-center justify-center gap-gutter-xs font-body text-label-lg disabled:opacity-60 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-surface-container"
                >
                  {uploading ? (
                    <>
                      <span
                        className="material-symbols-outlined text-body-md motion-safe:animate-spin"
                        aria-hidden="true"
                      >
                        progress_activity
                      </span>
                      <span>Uploading…</span>
                    </>
                  ) : (
                    <span>Upload to Azure Blob</span>
                  )}
                </button>
              </div>
            </div>
          </section>
        </div>
      </div>
    </ProtectedShell>
  );
}
