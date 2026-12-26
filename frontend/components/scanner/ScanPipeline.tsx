'use client';

import React, { useState, useEffect, useRef } from 'react';
import StageOrb, { OrbStatus } from './StageOrb';
import StageLogPanel from './StageLogPanel';

export interface PipelineStage {
  id: number;
  name: string;
  shortLabel: string;
  engine: string;
  description: string;
  logs: string[];
}

export const PIPELINE_STAGES: PipelineStage[] = [
  {
    id: 1,
    name: 'Queued',
    shortLabel: 'Queue',
    engine: 'Redis BullMQ Worker',
    description: 'Scan job verified, rate limits evaluated, and dispatched to background worker daemon.',
    logs: [
      'Authenticating repository access tokens via GitHub OAuth…',
      'Evaluating rate limits and per-user scan concurrency budget…',
      'BullMQ worker daemon claimed payload from priority queue.',
    ],
  },
  {
    id: 2,
    name: 'Repository Fetch',
    shortLabel: 'Fetch',
    engine: 'Git Sparse Checkout',
    description: 'Sparse-cloning target branch, walking directory tree, and resolving file index.',
    logs: [
      'Initiating sparse clone against branch target via GitHub API…',
      'Indexed 142 source files across 18 directories.',
      'Vendor and node_modules hierarchies excluded from scan scope.',
    ],
  },
  {
    id: 3,
    name: 'AST Parsing',
    shortLabel: 'Parse',
    engine: 'Tree-Sitter + Semgrep',
    description: 'Constructing abstract syntax trees, symbol tables, and data-flow taint graphs.',
    logs: [
      'Loaded Tree-Sitter grammars for TypeScript, Python, JavaScript, Go.',
      'Abstract Syntax Tree constructed for 142 source modules.',
      'Taint analysis propagation paths initialized for sink tracking.',
    ],
  },
  {
    id: 4,
    name: 'Deterministic SAST',
    shortLabel: 'SAST',
    engine: 'Semgrep Core Rules',
    description: 'Running Semgrep rule engine against committed patchline-rules.yml + OWASP/CWE patterns.',
    logs: [
      'Executing 248 deterministic Semgrep rulesets (patchline-rules.yml)…',
      'CWE-89 (SQL Injection) candidate matched in userController.js:42.',
      'CWE-79 (XSS) sink identified in profile.js:88 via innerHTML taint path.',
    ],
  },
  {
    id: 5,
    name: 'Supplementary AI Scan',
    shortLabel: 'AI Scan',
    engine: 'GPT-4.1 mini',
    description:
      'GPT-4.1 mini contextually enriches SAST candidates — pruning false positives and surfacing business-logic issues the deterministic rules cannot catch.',
    logs: [
      'Submitting SAST candidates to GPT-4.1 mini for semantic enrichment…',
      'Evaluating data-flow sanitization context for SQL Injection candidate…',
      'False-positive pruning complete. Confirmed true-positive rate: 94.2%.',
    ],
  },
  {
    id: 6,
    name: 'RAG Memory Recall',
    shortLabel: 'RAG',
    engine: 'Chroma Cloud Vector DB',
    description:
      "Embedding findings and querying Chroma finding_memory for semantically similar prior-art fixes from this account's history.",
    logs: [
      'Generating text-embedding-3-small vectors for each confirmed finding…',
      'Querying Chroma Cloud finding_memory (cosine similarity, threshold 0.35)…',
      'Retrieved 2 prior-art matches above threshold for fix-prompt augmentation.',
    ],
  },
  {
    id: 7,
    name: 'Severity Triage',
    shortLabel: 'Triage',
    engine: 'Patchline Risk Engine',
    description: 'Deduplicating findings, normalising severity, computing confidence scores and CWE classifications.',
    logs: [
      'Deduplicating overlapping SAST + AI findings by file + line range…',
      'Severity normalised to CRITICAL / HIGH / MEDIUM / LOW scale.',
      'Confidence scores and CWE classifications assigned to 3 findings.',
    ],
  },
  {
    id: 8,
    name: 'Awaiting Approval',
    shortLabel: 'Ready',
    engine: 'Patchline Gatekeeper',
    description: 'Scan artifacts persisted to MongoDB and Azure Blob Storage. Human approval gate armed.',
    logs: [
      'Scan report artifact written to Azure Blob Storage container.',
      'Finding metadata indexed in MongoDB scan_history collection.',
      'Human approval gate armed. Awaiting patch authorization.',
    ],
  },
];

const STAGE_SEEDS = [11, 29, 37, 49, 61, 79, 97, 113];

function formatDuration(totalSeconds: number): string {
  if (totalSeconds < 60) return `${totalSeconds}s`;
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  return `${mins}m ${secs}s`;
}

interface ScanPipelineProps {
  currentStageIndex?: number; // 0 to PIPELINE_STAGES.length - 1
  repo: string;
  branch: string;
  isScanning?: boolean;
  failedStageIndex?: number | null;
  onSelectStage?: (stage: PipelineStage) => void;
}

export default function ScanPipeline({
  currentStageIndex = 0,
  repo,
  branch,
  isScanning = true,
  failedStageIndex = null,
  onSelectStage,
}: ScanPipelineProps) {
  const stageCount = PIPELINE_STAGES.length;
  const lastIndex = stageCount - 1;
  const clampedIndex = Math.max(0, Math.min(lastIndex, currentStageIndex));

  const [manualStageId, setManualStageId] = useState<number | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(true);
  const [elapsedSec, setElapsedSec] = useState(0);
  const startRef = useRef<number>(Date.now());
  const wasScanningRef = useRef<boolean>(isScanning);

  // Reset elapsed timer when a new scan begins
  useEffect(() => {
    if (isScanning && !wasScanningRef.current) {
      startRef.current = Date.now();
      setElapsedSec(0);
      setManualStageId(null);
    }
    wasScanningRef.current = isScanning;
  }, [isScanning]);

  useEffect(() => {
    if (!isScanning) return;
    const interval = setInterval(() => {
      setElapsedSec(Math.floor((Date.now() - startRef.current) / 1000));
    }, 1000);
    return () => clearInterval(interval);
  }, [isScanning]);

  const activeStageObj = PIPELINE_STAGES[clampedIndex] || PIPELINE_STAGES[0];
  const selectedStage =
    (manualStageId !== null
      ? PIPELINE_STAGES.find((s) => s.id === manualStageId)
      : null) || activeStageObj;

  const handleStageClick = (stage: PipelineStage) => {
    setManualStageId(stage.id);
    setDrawerOpen(true);
    if (onSelectStage) onSelectStage(stage);
  };

  const isPipelineFinished = !isScanning && failedStageIndex === null && clampedIndex >= lastIndex;
  const progressPercent = isPipelineFinished
    ? 100
    : Math.min(99, Math.round(((clampedIndex + 1) / stageCount) * 100));

  const connectorInsetPct = 100 / (2 * stageCount);
  const connectorFillPct = isPipelineFinished
    ? 100
    : Math.max(0, Math.min(100, (clampedIndex / Math.max(1, lastIndex)) * 100));

  const statusAnnouncement =
    failedStageIndex !== null
      ? `Pipeline failed at Stage ${failedStageIndex + 1}: ${PIPELINE_STAGES[failedStageIndex]?.name ?? ''}`
      : isPipelineFinished
        ? 'Pipeline Execution Complete'
        : `Stage ${activeStageObj.id} of ${stageCount}: ${activeStageObj.name}`;

  return (
    <section
      aria-labelledby="pipeline-status-title"
      className="bg-surface-container border border-outline rounded-lg p-gutter-lg flex flex-col gap-gutter-lg relative overflow-hidden"
    >
      {/* Visually hidden live status announcer (fires once per stage change) */}
      <div role="status" aria-live="polite" className="sr-only">
        {statusAnnouncement}
      </div>

      {/* Decorative scanline while scanning (existing micro-animation) */}
      {isScanning && <div className="scanline" aria-hidden="true" />}

      {/* Header Row */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-gutter-md">
        <div className="flex flex-col gap-gutter-sm">
          <div className="flex flex-wrap items-center gap-gutter-sm">
            <span className="inline-flex items-center gap-gutter-xs font-label text-label-sm bg-primary/15 border border-primary text-soft-accent rounded-full px-gutter-sm py-0.5 uppercase">
              <span
                className={`w-1.5 h-1.5 rounded-full bg-accent shrink-0 ${isScanning ? 'pulse-dot' : ''}`}
                aria-hidden="true"
              />
              {stageCount}-Stage Remediation Engine
            </span>
            <span className="font-code text-code-sm text-on-surface-variant">
              {repo} ({branch})
            </span>
          </div>
          <h2
            id="pipeline-status-title"
            className="font-headline text-title-md text-on-surface"
          >
            {failedStageIndex !== null
              ? 'Pipeline Execution Failed'
              : isScanning
                ? 'Autonomous Pipeline Processing…'
                : 'Pipeline Execution Complete'}
          </h2>
        </div>

        <div className="flex items-center gap-gutter-lg shrink-0">
          <div className="flex flex-col items-start sm:items-end gap-gutter-xs">
            <span className="font-label text-label-sm uppercase tracking-wider text-on-surface-variant">
              DURATION
            </span>
            <span className="font-code text-label-lg text-on-surface tabular-nums">
              {formatDuration(elapsedSec)}
            </span>
          </div>
          <div className="flex flex-col items-start sm:items-end gap-gutter-xs">
            <span className="font-label text-label-sm uppercase tracking-wider text-on-surface-variant">
              PROGRESS
            </span>
            <span className="font-headline text-headline-lg text-accent tabular-nums leading-none">
              {progressPercent}%
            </span>
          </div>
        </div>
      </div>

      {/* Stage Orbs Row (Dynamic column count matching PIPELINE_STAGES.length) */}
      <div className="overflow-x-auto py-gutter-sm">
        <div
          className="relative grid gap-gutter-md mx-auto min-w-[760px] lg:min-w-0 items-start"
          style={{ gridTemplateColumns: `repeat(${stageCount}, minmax(0, 1fr))` }}
        >
          {/* Connector track + animated fill aligned with orb centers at every breakpoint */}
          <div
            className="absolute top-[36px] md:top-[40px] lg:top-[48px] h-0.5 connector-track z-0"
            style={{ left: `${connectorInsetPct}%`, right: `${connectorInsetPct}%` }}
            aria-hidden="true"
          >
            <div
              className="h-full connector-fill transition-[width] duration-[400ms] ease-out motion-reduce:transition-none"
              style={{ width: `${connectorFillPct}%` }}
            />
          </div>

          {PIPELINE_STAGES.map((stage, idx) => {
            let orbStatus: OrbStatus = 'pending';
            if (failedStageIndex !== null && idx === failedStageIndex) {
              orbStatus = 'failed';
            } else if (isPipelineFinished || idx < clampedIndex) {
              orbStatus = 'done';
            } else if (idx === clampedIndex && isScanning) {
              orbStatus = 'active';
            }

            const isSelected = selectedStage.id === stage.id;
            const isCurrentMarker = isPipelineFinished ? idx === lastIndex : idx === clampedIndex;
            const statusText =
              orbStatus === 'done'
                ? 'completed'
                : orbStatus === 'active'
                  ? 'in progress'
                  : orbStatus === 'failed'
                    ? 'failed'
                    : 'pending';

            return (
              <button
                key={stage.id}
                type="button"
                onClick={() => handleStageClick(stage)}
                aria-pressed={isSelected}
                aria-label={`${stage.name}, ${statusText}`}
                className="relative z-10 flex flex-col items-center text-center group rounded-DEFAULT p-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary cursor-pointer"
              >
                <span className="transition-transform duration-150 group-hover:scale-105 motion-reduce:transform-none">
                  <StageOrb
                    status={orbStatus}
                    fill={orbStatus === 'done' ? 1 : orbStatus === 'active' ? 0.35 : 0}
                    seed={STAGE_SEEDS[idx] ?? (idx + 1) * 17}
                    stageNumber={stage.id}
                  />
                </span>
                <span className="mt-3.5 font-body text-label-lg leading-snug text-on-surface">
                  {stage.name}
                </span>
                <span className="mt-1 font-code text-code-sm text-on-surface-variant">
                  {stage.engine.split(' ')[0]}
                </span>
                {(isSelected || isCurrentMarker) && (
                  <span
                    className={`w-6 h-0.5 rounded-full mt-2 ${
                      isSelected ? 'bg-primary' : 'bg-accent/50'
                    }`}
                    aria-hidden="true"
                  />
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Stage Detail Panel */}
      <div className="bg-surface-container-high border border-outline rounded-md p-gutter-md flex flex-col gap-gutter-md">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-gutter-md">
          <div className="flex items-start gap-gutter-md min-w-0">
            <span className="w-7 h-7 rounded-full bg-primary/20 border border-primary text-soft-accent font-label text-label-sm flex items-center justify-center shrink-0 mt-0.5">
              {selectedStage.id}
            </span>
            <div className="flex flex-col gap-gutter-xs min-w-0">
              <div className="flex flex-wrap items-center gap-gutter-sm">
                <h3 className="font-body text-title-md text-on-surface font-semibold">
                  Stage {selectedStage.id}: {selectedStage.name}
                </h3>
                <span className="font-code text-code-sm bg-surface-container border border-outline text-on-surface-variant rounded-sm px-gutter-sm py-0.5">
                  {selectedStage.engine}
                </span>
              </div>
              <p className="font-body text-body-md text-on-surface-variant">
                {selectedStage.description}
              </p>
            </div>
          </div>

          <button
            type="button"
            aria-expanded={drawerOpen}
            onClick={() => setDrawerOpen((prev) => !prev)}
            className="self-start sm:self-center inline-flex items-center gap-gutter-xs px-gutter-sm py-gutter-xs rounded-DEFAULT bg-surface-container border border-outline text-on-surface-variant hover:text-on-surface hover:border-accent transition-colors duration-state-change ease-state-change shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          >
            <span className="font-code text-label-md">
              {drawerOpen ? 'Collapse Logs' : 'View Stream Logs'}
            </span>
            <span className="material-symbols-outlined text-body-md" aria-hidden="true">
              {drawerOpen ? 'expand_less' : 'expand_more'}
            </span>
          </button>
        </div>

        {/* Isolated Log Panel */}
        {drawerOpen && (
          <StageLogPanel
            stageId={selectedStage.id}
            stageSlug={selectedStage.shortLabel}
            engine={selectedStage.engine}
            logs={selectedStage.logs}
            isLive={isScanning && selectedStage.id === activeStageObj.id}
          />
        )}
      </div>
    </section>
  );
}
