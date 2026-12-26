# 🛡️ PatchLine AI

### AI-Powered Vulnerability Detection, Automated Remediation & Verified Pull Requests

**Detect → Explain → Fix → Verify → Approve → Pull Request**

PatchLine AI is an AI-powered application security platform that identifies vulnerabilities in software repositories, analyzes their root causes, generates intelligent code fixes, verifies those fixes through automated testing and security rescanning, and creates human-approved GitHub Pull Requests.

Instead of simply reporting vulnerabilities, PatchLine aims to close the gap between vulnerability detection and secure remediation.

---

## 🚨 Problem Statement

Modern software development involves complex dependencies, continuously changing codebases, and increasing security risks.

Traditional security scanners can identify vulnerabilities, but developers still need to:

- Understand the root cause of each vulnerability.
- Determine its potential impact.
- Research appropriate remediation techniques.
- Manually modify vulnerable code.
- Run tests to ensure the fix doesn't break existing functionality.
- Verify that the vulnerability has actually been resolved.

This creates a gap between detecting vulnerabilities and successfully fixing them.

## 💡 Our Solution

PatchLine AI introduces an intelligent remediation pipeline that combines security scanning, AI-powered analysis, automated code modification, isolated execution, and human-controlled GitHub integration.

The platform:

1. Connects to GitHub repositories.
2. Scans source code and dependencies for vulnerabilities.
3. Explains vulnerabilities with their severity, root cause, and potential impact.
4. Retrieves relevant security knowledge to guide remediation.
5. Generates targeted code patches using AI.
6. Executes tests and security scans against the modified code.
7. Retries failed remediation attempts up to three times.
8. Requests human approval before creating a Pull Request.

**Core principle:** No unverified AI-generated fix should be submitted as a trusted remediation.

---

## 🔄 System Workflow

```mermaid
flowchart TD
    A[Connect GitHub Repository] --> B[Repository Ingestion]
    B --> C[Security Scanning]
    C --> D[Vulnerability Detection]
    D --> E[AI Root Cause Analysis]
    E --> F[Retrieve Security Knowledge]
    F --> G[AI Patch Generation]
    G --> H[Isolated Docker Execution]
    H --> I[Run Tests and Rescan]
    I --> J{Verification Passed?}
    J -->|No| K{Attempts < 3?}
    K -->|Yes| G
    K -->|No| L[Report Failed Remediation]
    J -->|Yes| M[Human Approval]
    M --> N{Approved?}
    N -->|No| O[Reject or Request Changes]
    N -->|Yes| P[Create GitHub Pull Request]
```

---

## ✨ Key Features

### 1. GitHub Repository Integration
- Secure repository connection.
- Repository selection and management.
- Automated repository ingestion.
- GitHub webhook integration.

### 2. Intelligent Vulnerability Detection
- Static Application Security Testing (SAST).
- Secret and credential detection.
- Dependency vulnerability analysis.
- Severity classification.
- Vulnerability tracking and history.

### 3. AI-Powered Vulnerability Analysis
- Root cause identification.
- Context-aware vulnerability explanations.
- Security impact assessment.
- Relevant security documentation retrieval.
- Remediation recommendations.

### 4. Automated Code Remediation
- AI-generated code patches.
- Context-aware code modifications.
- Minimal and targeted changes.
- Patch review before execution.

### 5. Automated Patch Verification
- Isolated Docker-based execution.
- Automated test execution.
- Post-fix security rescanning.
- Verification result tracking.
- Up to three remediation attempts.

### 6. Human-in-the-Loop Approval
- Review generated patches.
- Inspect code differences.
- Approve or reject proposed changes.
- Maintain control over repository modifications.

### 7. GitHub Pull Request Automation
- Automated branch creation.
- Verified code commits.
- Pull Request generation.
- Vulnerability and remediation summaries.
- Audit trail for remediation activity.

---

## 🏗️ Technology Stack

| Layer | Technologies |
|---|---|
| Frontend | Next.js 16, React 19, TypeScript |
| Styling | Tailwind CSS 4 |
| Backend | Node.js, Express.js |
| AI Microservice | Python, FastAPI |
| Primary Database | MongoDB |
| Authentication | Supabase Auth, RS256 JWT |
| Cache & Queue | Redis, BullMQ |
| Vector Database | Pinecone |
| Search Engine | Elasticsearch |
| Object Storage | Azure Blob Storage |
| AI Providers | Featherless AI, GPT fallback |
| Security Scanning | Semgrep, Gitleaks, OSV-Scanner, Trivy |
| Execution Environment | Docker |
| Source Control | GitHub API and GitHub Apps |

---

## 🧠 AI Architecture

PatchLine uses specialized AI responsibilities instead of relying on a single general-purpose chatbot.

| Component | Responsibility |
|---|---|
| Vulnerability Analyzer | Understand detected security issues |
| Root Cause Analyzer | Identify underlying coding mistakes |
| Knowledge Retrieval | Retrieve relevant security information |
| Fix Generator | Generate corrective code patches |
| Patch Reviewer | Review proposed modifications |
| Verification Controller | Interpret test and scan results |
| Retry Controller | Manage failed remediation attempts |

### Retrieval-Augmented Generation (RAG)

Pinecone stores and retrieves relevant security documentation, vulnerability information, and remediation knowledge.

Knowledge sources include:

- OWASP Top 10
- MITRE CWE
- MITRE CVE
- National Vulnerability Database (NVD)
- Open Source Vulnerabilities (OSV)

---

## 🔐 Security and Reliability

Security is a core requirement of PatchLine.

- Execute untrusted repository code in isolated containers.
- Apply CPU, memory and execution-time limits.
- Restrict network access during execution.
- Never expose production credentials to test environments.
- Validate AI-generated patches before approval.
- Re-scan repositories after applying fixes.
- Prevent automatic submission of unverified patches.
- Maintain audit logs of important operations.
- Apply appropriate GitHub App permissions.

---

## 🏛️ High-Level Architecture

```mermaid
flowchart TB
    U[Developer] --> FE[Next.js Dashboard]
    FE --> API[Express Backend]
    API --> GH[GitHub Integration]
    API --> DB[(MongoDB)]
    API --> Q[Redis + BullMQ]
    Q --> W[Background Workers]
    W --> SEC[Security Scanning Engine]
    SEC --> AI[FastAPI AI Service]
    AI --> LLM[Featherless / GPT]
    AI --> VDB[(Pinecone)]
    W --> ES[(Elasticsearch)]
    W --> AZ[Azure Blob Storage]
    W --> DOCKER[Docker Sandbox]
    DOCKER --> VERIFY[Verification Engine]
    VERIFY --> HUMAN[Human Approval]
    HUMAN --> PR[GitHub Pull Request]
```

---

## 📊 Expected Outcomes

PatchLine aims to:

- Reduce manual vulnerability remediation effort.
- Accelerate the security-fix workflow.
- Improve developer understanding of security issues.
- Reduce the risk of unverified AI-generated code.
- Provide traceable and reproducible remediation.
- Integrate security remediation directly into developer workflows.

---

## 🚀 Getting Started

### Prerequisites

- Node.js
- Python
- Docker
- MongoDB
- Redis
- GitHub App credentials
- AI provider API credentials

### Installation

Clone the repository:

```bash
git clone https://github.com/VivenG-2007/patchline.ai.git

cd patchline.ai
```

Install frontend and backend dependencies according to their respective package configurations.

Configure environment variables using the provided `.env.example` files.

Start the required infrastructure and services.

> Detailed setup commands, service configuration, database initialization and deployment instructions will be documented as the implementation evolves.

---

## 🗺️ Development Roadmap

- [ ] GitHub App integration
- [ ] Repository ingestion
- [ ] Security scanning engine
- [ ] Vulnerability classification
- [ ] AI vulnerability explanation
- [ ] RAG-based security knowledge retrieval
- [ ] AI code patch generation
- [ ] Isolated Docker execution
- [ ] Automated test execution
- [ ] Post-fix security verification
- [ ] Three-attempt remediation controller
- [ ] Human approval workflow
- [ ] Automated GitHub Pull Requests
- [ ] Audit logging and monitoring
- [ ] Production deployment

---

## 🎯 Vision

PatchLine aims to move application security beyond vulnerability detection towards intelligent, verified and developer-controlled remediation.

**We don't just identify vulnerabilities. We help developers fix them, verify the fixes, and confidently deliver secure code.**

---

## 👨‍💻 Project

**Project:** PatchLine AI  
**Category:** AI | Cybersecurity | Developer Tools | Application Security  
**Repository:** [VivenG-2007/patchline.ai](https://github.com/VivenG-2007/patchline.ai)

*Building a safer software development ecosystem, one verified patch at a time.*