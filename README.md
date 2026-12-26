# 🛡️ PatchLine AI

### AI-Powered Vulnerability Detection, Automated Remediation & Verified Pull Requests

<p align="center">
  <strong>Detect → Explain → Fix → Verify → Approve → Pull Request</strong>
</p>

PatchLine AI is an intelligent application security platform that detects vulnerabilities in software repositories, analyzes their root causes, generates AI-powered fixes, validates patches through isolated execution and automated security testing, and creates human-approved GitHub Pull Requests.

Unlike traditional vulnerability scanners that only report security issues, PatchLine focuses on the complete vulnerability remediation lifecycle.

---

## 📌 Table of Contents

- [Overview](#-overview)
- [Problem Statement](#-problem-statement)
- [Solution](#-solution)
- [Core Workflow](#-core-workflow)
- [Features](#-features)
- [System Architecture](#-system-architecture)
- [Technology Stack](#-technology-stack)
- [Project Structure](#-project-structure)
- [AI Architecture](#-ai-architecture)
- [Security Architecture](#-security-architecture)
- [Database Architecture](#-database-architecture)
- [API Overview](#-api-overview)
- [Installation](#-installation)
- [Environment Configuration](#-environment-configuration)
- [Running the Project](#-running-the-project)
- [Deployment](#-deployment)
- [Development Roadmap](#-development-roadmap)
- [Security](#-security)
- [Contributing](#-contributing)
- [License](#-license)

---

## 🌟 Overview

Software development increasingly depends on third-party libraries, open-source packages, APIs and complex application architectures.

These dependencies introduce security risks that can remain unnoticed until vulnerabilities are discovered.

Existing security tools can detect vulnerabilities, but developers still need to manually understand, fix, test and verify them.

PatchLine AI bridges this gap through an automated, AI-assisted remediation pipeline.

### What PatchLine Does

1. Connects to a developer's GitHub repository.
2. Analyzes source code and dependencies.
3. Detects vulnerabilities using security scanning tools.
4. Explains vulnerabilities using AI.
5. Retrieves relevant security knowledge through RAG.
6. Generates context-aware code patches.
7. Executes modifications inside isolated environments.
8. Runs automated tests and security rescans.
9. Retries unsuccessful fixes up to three times.
10. Requests human approval.
11. Creates a GitHub Pull Request containing verified changes.

---

## 🚨 Problem Statement

Traditional application security workflows have a significant limitation: identifying vulnerabilities does not automatically resolve them.

Developers often face:

- Large numbers of security findings.
- Difficulty understanding vulnerability root causes.
- Time-consuming manual remediation.
- Limited knowledge of secure coding practices.
- Risk of introducing new bugs while fixing existing ones.
- Repetitive testing and verification processes.
- Lack of traceability between detection and remediation.

The result is a gap between vulnerability discovery and secure software delivery.

## 💡 Proposed Solution

PatchLine introduces an AI-powered security remediation system that combines deterministic security scanners, contextual AI analysis, automated patch generation, isolated verification and human-controlled GitHub automation.

Its primary objective is to transform security findings into tested, reviewable and traceable code changes.

---

## 🔄 Core Workflow

```mermaid
flowchart TD
    A[Developer Connects GitHub] --> B[Repository Ingestion]
    B --> C[Security Scanning]
    C --> D[Vulnerability Detection]
    D --> E[AI Root Cause Analysis]
    E --> F[RAG Knowledge Retrieval]
    F --> G[AI Fix Generation]
    G --> H[Docker Isolated Execution]
    H --> I[Automated Tests and Rescan]
    I --> J{Verification Successful?}
    J -->|No| K{Retry Limit Reached?}
    K -->|No| G
    K -->|Yes| L[Report Failed Remediation]
    J -->|Yes| M[Human Approval]
    M --> N{Approved?}
    N -->|No| O[Reject or Request Changes]
    N -->|Yes| P[Create GitHub PR]
    P --> Q[Audit and History]
```

### Remediation Safety Rule

**A generated patch must never be treated as a verified fix merely because the AI produced it.**

A patch must pass the configured verification checks and receive explicit human approval before GitHub Pull Request creation.

---

## ✨ Features

### 1. GitHub Repository Integration

- GitHub App authentication.
- Repository connection and selection.
- Repository ingestion.
- Webhook-based event handling.
- Branch and Pull Request integration.

### 2. Vulnerability Detection

- Static Application Security Testing.
- Hardcoded secret detection.
- Dependency vulnerability analysis.
- Vulnerability severity classification.
- Security finding management.

### 3. AI-Powered Analysis

- Vulnerability explanation.
- Root cause identification.
- Security impact assessment.
- Context-aware remediation suggestions.
- Security knowledge retrieval.

### 4. Automated Code Remediation

- AI-generated code patches.
- Context-aware code modifications.
- Targeted changes.
- Patch review and comparison.
- Retry mechanism for failed remediation.

### 5. Automated Verification

- Docker-based isolated execution.
- Automated test execution.
- Post-fix security scanning.
- Verification result tracking.
- Maximum three remediation attempts.

### 6. Human-in-the-Loop Approval

- Review generated code changes.
- Inspect patch differences.
- Approve or reject remediation.
- Maintain developer control over repository modifications.

### 7. GitHub Pull Request Automation

- Branch creation.
- Commit generation.
- Verified code submission.
- Automated Pull Request creation.
- Remediation summaries.
- Audit history.

### 8. Security Dashboard

- Repository overview.
- Vulnerability statistics.
- Severity distribution.
- Scan history.
- Remediation progress.
- Verification status.

---

## 🏗️ System Architecture

```mermaid
flowchart TB
    USER[Developer] --> FRONTEND[Next.js Dashboard]
    FRONTEND --> BACKEND[Express API Gateway]

    BACKEND --> AUTH[Authentication]
    BACKEND --> GITHUB[GitHub App Integration]
    BACKEND --> MONGO[(MongoDB)]
    BACKEND --> REDIS[(Redis)]
    
    REDIS --> QUEUE[BullMQ Job Queue]
    QUEUE --> WORKER[Background Workers]

    WORKER --> SCAN[Security Scanning Engine]
    SCAN --> SEM[Semgrep]
    SCAN --> GIT[Gitleaks]
    SCAN --> OSV[OSV Scanner]

    WORKER --> AI[FastAPI AI Service]
    AI --> LLM[Featherless / GPT]
    AI --> RAG[Pinecone RAG]

    WORKER --> ES[(Elasticsearch)]
    WORKER --> AZURE[Azure Blob Storage]

    WORKER --> DOCKER[Docker Sandbox]
    DOCKER --> VERIFY[Verification Engine]

    VERIFY --> APPROVAL[Human Approval]
    APPROVAL --> PR[GitHub Pull Request]
```

---

## 💻 Technology Stack

| Component | Technology | Purpose |
|---|---|---|
| Frontend | Next.js 16 | Web application |
| UI Framework | React 19 | Interactive interface |
| Language | TypeScript | Frontend and backend development |
| Styling | Tailwind CSS 4 | UI styling |
| Backend | Node.js + Express | API and orchestration |
| AI Microservice | Python + FastAPI | AI processing |
| Primary Database | MongoDB | Application data |
| Authentication | Supabase Auth + RS256 JWT | Authentication |
| Queue | BullMQ | Background jobs |
| Cache | Redis | Caching and job coordination |
| Vector Database | Pinecone | RAG retrieval |
| Search Engine | Elasticsearch | Security finding search |
| Object Storage | Azure Blob Storage | Scan artifacts |
| AI Providers | Featherless AI + GPT fallback | AI inference |
| Execution | Docker | Isolated code execution |
| Source Control | GitHub API | Repository automation |

### Security Scanning Tools

| Tool | Responsibility |
|---|---|
| Semgrep | Static application security testing |
| Gitleaks | Secret detection |
| OSV-Scanner | Dependency vulnerability detection |
| Trivy | Container and filesystem scanning |
| Bandit | Python security analysis |
| ESLint | JavaScript and TypeScript analysis |

---

## 📁 Project Structure

The following is the proposed complete monorepo structure. Adapt individual directory names to the actual implementation.

```text
patchline.ai/
│
├── frontend/
│   ├── app/
│   │   ├── dashboard/
│   │   ├── repositories/
│   │   ├── vulnerabilities/
│   │   ├── remediation/
│   │   ├── history/
│   │   └── settings/
│   │
│   ├── components/
│   ├── hooks/
│   ├── lib/
│   ├── services/
│   ├── types/
│   ├── public/
│   ├── package.json
│   └── tsconfig.json
│
├── backend/
│   ├── src/
│   │   ├── config/
│   │   ├── controllers/
│   │   ├── middleware/
│   │   ├── models/
│   │   ├── routes/
│   │   ├── services/
│   │   ├── integrations/
│   │   ├── queues/
│   │   ├── workers/
│   │   ├── webhooks/
│   │   ├── utils/
│   │   └── server.ts
│   │
│   └── package.json
│
├── ai-service/
│   ├── app/
│   │   ├── agents/
│   │   ├── analyzers/
│   │   ├── remediation/
│   │   ├── retrieval/
│   │   ├── embeddings/
│   │   ├── verification/
│   │   ├── providers/
│   │   ├── schemas/
│   │   └── main.py
│   │
│   └── requirements.txt
│
├── security-engine/
│   ├── scanners/
│   │   ├── semgrep/
│   │   ├── gitleaks/
│   │   ├── osv/
│   │   └── trivy/
│   │
│   ├── rules/
│   ├── parsers/
│   └── reports/
│
├── sandbox/
│   ├── Dockerfile
│   ├── execution/
│   ├── test-runner/
│   └── policies/
│
├── infrastructure/
│   ├── docker/
│   ├── compose.yaml
│   ├── deployment/
│   └── monitoring/
│
├── scripts/
├── docs/
├── .github/
│   └── workflows/
│
├── .env.example
├── .gitignore
├── README.md
└── LICENSE
```

---

## 🧠 AI Architecture

PatchLine uses specialized AI components to handle different stages of vulnerability remediation.

| Component | Responsibility |
|---|---|
| Vulnerability Analyzer | Analyze detected findings |
| Root Cause Analyzer | Identify the underlying issue |
| Security Knowledge Retriever | Retrieve relevant documentation |
| Fix Generator | Generate remediation patches |
| Patch Reviewer | Review generated changes |
| Verification Controller | Analyze test and scan results |
| Retry Controller | Manage unsuccessful attempts |

### Retrieval-Augmented Generation

Pinecone provides contextual security knowledge to AI components.

Knowledge sources:

- OWASP Top 10
- MITRE CWE
- MITRE CVE
- National Vulnerability Database
- Open Source Vulnerabilities database
- Secure coding documentation

Official resources:

- https://owasp.org/www-project-top-ten/
- https://cwe.mitre.org/
- https://nvd.nist.gov/
- https://osv.dev/

---

## 🔐 Security Architecture

Security is a fundamental requirement rather than an optional feature.

PatchLine follows these principles:

- Execute repository code only inside isolated environments.
- Enforce CPU, memory and execution-time limits.
- Restrict unnecessary network access.
- Never expose production secrets to execution containers.
- Validate AI-generated modifications.
- Run tests and security scans after modifications.
- Prevent automatic submission of unverified patches.
- Require explicit human approval.
- Maintain audit logs.
- Apply least-privilege GitHub permissions.

---

## 🗄️ Database Architecture

| Database | Stored Information |
|---|---|
| MongoDB | Users, repositories, scans, findings and remediation history |
| Redis | Job queues, cache and temporary coordination data |
| Pinecone | Security documentation embeddings |
| Elasticsearch | Searchable vulnerability findings |
| Azure Blob | Reports, scan artifacts and execution outputs |

Each storage system has a separate responsibility to avoid unnecessary duplication.

---

## 🔌 API Overview

The following endpoints describe the intended API surface.

| Method | Endpoint | Description |
|---|---|---|
| POST | `/api/auth/register` | Register user |
| POST | `/api/auth/login` | Authenticate user |
| GET | `/api/auth/me` | Get current user |
| GET | `/api/repositories` | List repositories |
| POST | `/api/repositories/connect` | Connect repository |
| POST | `/api/scans` | Start security scan |
| GET | `/api/scans/:id` | Get scan details |
| GET | `/api/vulnerabilities` | List findings |
| GET | `/api/vulnerabilities/:id` | Get finding details |
| POST | `/api/remediation/:id/generate` | Generate a fix |
| POST | `/api/remediation/:id/verify` | Verify patch |
| POST | `/api/remediation/:id/approve` | Approve patch |
| POST | `/api/remediation/:id/reject` | Reject patch |
| POST | `/api/pull-requests` | Create approved PR |
| GET | `/api/history` | Retrieve activity history |
| POST | `/api/webhooks/github` | Receive GitHub events |

These are planned endpoint contracts; actual route names should match the implementation.

---

## ⚙️ Installation

### Prerequisites

Install the following:

- Node.js
- Python 3.11+
- Docker and Docker Compose
- MongoDB
- Redis
- Git
- GitHub account
- AI provider API credentials

### 1. Clone the Repository

```bash
git clone https://github.com/VivenG-2007/patchline.ai.git

cd patchline.ai
```

### 2. Configure Environment Variables

Create the required environment files from the provided examples.

```bash
cp .env.example .env
```

Configure the necessary API keys, database connections and authentication credentials.

### 3. Install Frontend Dependencies

```bash
cd frontend
npm install
```

### 4. Install Backend Dependencies

```bash
cd backend
npm install
```

### 5. Install AI Service Dependencies

```bash
cd ai-service

python -m venv .venv

# Windows
.venv\Scripts\activate

# Linux / macOS
source .venv/bin/activate

pip install -r requirements.txt
```

### 6. Start Infrastructure

Use the provided Docker Compose configuration to start the required infrastructure services.

```bash
docker compose up -d
```

### 7. Run Application Services

Start the frontend, backend and AI service in their respective directories using their configured development commands.

---

## 🔑 Environment Configuration

Example environment variables:

```env
# Application
NODE_ENV=development

# MongoDB
MONGODB_URI=

# Redis
REDIS_URL=

# Supabase
SUPABASE_URL=
SUPABASE_ANON_KEY=
SUPABASE_SERVICE_ROLE_KEY=

# GitHub App
GITHUB_APP_ID=
GITHUB_PRIVATE_KEY=
GITHUB_WEBHOOK_SECRET=

# AI Providers
FEATHERLESS_API_KEY=
OPENAI_API_KEY=

# Pinecone
PINECONE_API_KEY=
PINECONE_INDEX=finding-memory
PINECONE_HOST=

# Elasticsearch
ELASTICSEARCH_URL=
ELASTICSEARCH_API_KEY=

# Azure Blob Storage
AZURE_STORAGE_CONNECTION_STRING=
AZURE_STORAGE_CONTAINER=

# JWT
JWT_PRIVATE_KEY=
JWT_PUBLIC_KEY=
```

Only configure services that are enabled in your deployment. Never commit `.env` files, API keys, private keys or credentials to GitHub.

---

## ☁️ Deployment Architecture

The proposed deployment model separates application services, background processing and storage.

| Component | Suggested Platform |
|---|---|
| Frontend | Vercel |
| Express Backend | Azure Container Apps |
| FastAPI Service | Azure Container Apps |
| Background Workers | Docker containers |
| MongoDB | MongoDB Atlas |
| Redis | Redis Cloud |
| Pinecone | Managed serverless index |
| Elasticsearch | Elastic Cloud |
| Object Storage | Azure Blob Storage |
| Repository Integration | GitHub Apps |

---

## 🗺️ Development Roadmap

### Phase 1 – Foundation
- [ ] Application architecture
- [ ] Frontend dashboard
- [ ] Backend API
- [ ] Authentication
- [ ] MongoDB integration
- [ ] GitHub App integration

### Phase 2 – Vulnerability Detection
- [ ] Repository ingestion
- [ ] Semgrep integration
- [ ] Gitleaks integration
- [ ] OSV-Scanner integration
- [ ] Vulnerability classification
- [ ] Scan history

### Phase 3 – AI Intelligence
- [ ] FastAPI AI service
- [ ] Featherless integration
- [ ] GPT fallback
- [ ] Pinecone integration
- [ ] RAG pipeline
- [ ] Root cause analysis
- [ ] AI remediation generation

### Phase 4 – Verification
- [ ] Docker sandbox
- [ ] Isolated execution
- [ ] Automated test runner
- [ ] Security rescanning
- [ ] Retry controller
- [ ] Patch verification

### Phase 5 – GitHub Automation
- [ ] Human approval workflow
- [ ] Branch creation
- [ ] Commit generation
- [ ] Pull Request automation
- [ ] Audit logs

### Phase 6 – Production
- [ ] Cloud deployment
- [ ] Monitoring
- [ ] Rate limiting
- [ ] Security hardening
- [ ] Performance optimization

---

## 🛡️ Security

If you discover a security vulnerability in PatchLine, please report it responsibly to the project maintainers rather than publicly exposing exploitable details.

Do not submit real credentials, private repository secrets or sensitive production data in bug reports.

---

## 🤝 Contributing

Contributions, suggestions and security improvements are welcome.

1. Fork the repository.
2. Create a feature branch.
3. Implement your changes.
4. Add appropriate tests.
5. Submit a Pull Request.

```bash
git checkout -b feature/your-feature-name

git add .

git commit -m "feat: describe your changes"

git push origin feature/your-feature-name
```

---

## 📄 License

This project is currently under development. Licensing terms will be specified in the repository's LICENSE file.

---

## 🎯 Vision

PatchLine aims to transform application security from a detection-focused process into a complete, intelligent and verified remediation lifecycle.

**We don't just find vulnerabilities. We help developers fix them, verify the fixes and confidently deliver secure code.**

---

<p align="center">
  <strong>PatchLine AI</strong><br/>
  <em>From Vulnerability Detection to Verified Remediation.</em>
</p>

<p align="center">
  Built with ❤️ by <a href="https://github.com/VivenG-2007">Viven Gorantla</a>
</p>