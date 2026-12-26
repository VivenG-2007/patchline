export type RepoStatus = 'ready' | 'indexing' | 'failed';
export type RepoSource = 'github' | 'zip';

export interface PlaceholderRepo {
  id: string;
  name: string;
  source: RepoSource;
  status: RepoStatus;
  progress?: number;
  defaultBranch: string;
  commitSha: string;
  languages: string[];
  framework: string;
  fileCount: number;
  lastIndexed: string;
}

export interface ClaimTag {
  label: string;
  confidence: 'confirmed' | 'inferred';
}

export interface CallFlowStep {
  step: number;
  symbol: string;
  detail: string;
  confidence: 'confirmed' | 'inferred';
}

export interface ChatExchange {
  id: string;
  timestamp: string;
  question: string;
  summary: string;
  claims: ClaimTag[];
  steps: CallFlowStep[];
  sources: string[];
}

export interface PastConversation {
  id: string;
  title: string;
  updatedAt: string;
  messageCount: number;
}

export const PLACEHOLDER_REPOS: PlaceholderRepo[] = [
  {
    id: 'payments-api',
    name: 'acme/payments-api',
    source: 'github',
    status: 'ready',
    defaultBranch: 'main',
    commitSha: '8f3a2c1',
    languages: ['TypeScript', 'SQL'],
    framework: 'NestJS 10',
    fileCount: 418,
    lastIndexed: '14m ago',
  },
  {
    id: 'identity-service',
    name: 'acme/identity-service',
    source: 'github',
    status: 'indexing',
    progress: 62,
    defaultBranch: 'main',
    commitSha: '4d9e10b',
    languages: ['Go', 'Protobuf'],
    framework: 'Gin + gRPC',
    fileCount: 284,
    lastIndexed: 'Indexing now',
  },
  {
    id: 'legacy-billing',
    name: 'acme/legacy-billing.zip',
    source: 'zip',
    status: 'failed',
    defaultBranch: 'archive',
    commitSha: 'e12c88a',
    languages: ['Java', 'XML'],
    framework: 'Spring Boot 2',
    fileCount: 612,
    lastIndexed: '2h ago',
  },
  {
    id: 'webhook-worker',
    name: 'acme/webhook-worker',
    source: 'github',
    status: 'ready',
    defaultBranch: 'main',
    commitSha: '9c04b77',
    languages: ['TypeScript'],
    framework: 'Fastify 4',
    fileCount: 149,
    lastIndexed: '3h ago',
  },
];

export const PLACEHOLDER_PAST_CONVERSATIONS: PastConversation[] = [
  {
    id: 'conv-1',
    title: 'JWT rotation & refresh token revocation flow',
    updatedAt: 'Yesterday · 16:40',
    messageCount: 6,
  },
  {
    id: 'conv-2',
    title: 'Stripe webhook signature verification boundary',
    updatedAt: 'Sep 18 · 11:12',
    messageCount: 4,
  },
  {
    id: 'conv-3',
    title: 'PostgreSQL connection pooling and lock timeouts',
    updatedAt: 'Sep 15 · 09:25',
    messageCount: 8,
  },
];

export const PLACEHOLDER_CHAT_EXCHANGES: ChatExchange[] = [
  {
    id: 'ex-1',
    timestamp: '10:14',
    question:
      'How does POST /v1/auth/login validate credentials and issue a session token?',
    summary:
      'The login route delegates credential verification to CredentialService using Argon2id and signs an RS256 access token with a rotating refresh token stored in PostgreSQL. Downstream audit telemetry is dispatched through an event emitter.',
    claims: [
      { label: 'AuthController -> CredentialService.verifyPassword', confidence: 'confirmed' },
      { label: 'TokenIssuer -> refresh_tokens INSERT', confidence: 'confirmed' },
      { label: 'AuditEventBus async listener binding', confidence: 'inferred' },
    ],
    steps: [
      {
        step: 1,
        symbol: 'AuthController.login',
        detail: 'Parses and validates email/password DTO via LoginSchema before invoking auth service.',
        confidence: 'confirmed',
      },
      {
        step: 2,
        symbol: 'CredentialService.verifyPassword',
        detail: 'Fetches user record by normalized email and verifies Argon2id digest in constant time.',
        confidence: 'confirmed',
      },
      {
        step: 3,
        symbol: 'TokenIssuer.issueSessionPair',
        detail: 'Signs 15m RS256 JWT and writes hashed refresh token row with family_id.',
        confidence: 'confirmed',
      },
      {
        step: 4,
        symbol: 'AuditEventBus.emit("auth.login")',
        detail: 'Publishes login event consumed by SIEM forwarder registered dynamically at boot.',
        confidence: 'inferred',
      },
    ],
    sources: [
      'src/auth/login.ts:42-67',
      'src/auth/credential.service.ts:19-54',
      'src/tokens/jwt-issuer.ts:88-119',
      'src/events/audit-bus.ts:14-29',
    ],
  },
  {
    id: 'ex-2',
    timestamp: '10:16',
    question:
      'Which endpoints write to ledger_entries and could be exposed to race conditions?',
    summary:
      'Two HTTP handlers and one background webhook consumer insert into ledger_entries. TransferService wraps writes in a SERIALIZABLE transaction with an idempotency key, whereas WebhookRetryConsumer updates balances outside a row lock.',
    claims: [
      { label: 'TransferService -> ledger_entries (SERIALIZABLE)', confidence: 'confirmed' },
      { label: 'PayoutController -> TransferService.debit', confidence: 'confirmed' },
      { label: 'WebhookRetryConsumer concurrent replay window', confidence: 'inferred' },
    ],
    steps: [
      {
        step: 1,
        symbol: 'PayoutController.createPayout',
        detail: 'Requires Idempotency-Key header and passes request to TransferService.debit.',
        confidence: 'confirmed',
      },
      {
        step: 2,
        symbol: 'TransferService.debit',
        detail: 'Acquires SELECT ... FOR UPDATE on accounts row before inserting ledger_entries.',
        confidence: 'confirmed',
      },
      {
        step: 3,
        symbol: 'WebhookRetryConsumer.handleSettlement',
        detail: 'Reads settlement status and appends ledger adjustment without an advisory lock.',
        confidence: 'inferred',
      },
    ],
    sources: [
      'src/ledger/transfer.service.ts:104-148',
      'src/payouts/payout.controller.ts:31-62',
      'src/webhooks/stripe-retry.ts:61-93',
      'db/migrations/014_ledger_entries.sql:12-38',
    ],
  },
];

export const PLACEHOLDER_STARTER_QUESTIONS: string[] = [
  'Trace authentication middleware on /v1/payouts',
  'List database queries without parameterized inputs',
  'Map external webhook entrypoints and consumers',
];
