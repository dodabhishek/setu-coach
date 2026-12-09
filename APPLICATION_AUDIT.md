# SetuCoach application audit

Audit date: 2026-12-09

## Architecture

SetuCoach is a single Next.js 15 application written in TypeScript. The App Router serves the
learner and operations interfaces and `/api/v1` route handlers. Prisma is the data access layer for
PostgreSQL. Domain logic is kept in `src/lib` modules, while durable asynchronous work is handled
by the standalone email and execution worker scripts.

## Current structure

- `src/app/` — App Router pages, interactive forms, and API handlers.
- `src/lib/auth`, `rbac`, `security` — sessions, MFA, recovery, authorization, and security headers.
- `src/lib/cohorts`, `enrollment`, `attendance`, `progress` — learner lifecycle and reporting rules.
- `src/lib/assessments`, `execution` — quiz scoring, coding submissions, provider polling, and worker recovery.
- `src/lib/notifications`, `certificates`, `storage` — messaging, certificate operations, and private assets.
- `prisma/schema.prisma` and `prisma/changes/` — PostgreSQL model and additive migration history.
- `scripts/` — independently deployable email and execution workers.
- `docs/` — architecture, security, feature-specific operations, and testing notes.

## Data and request flow

Browser requests enter through App Router pages or `/api/v1` handlers. API handlers resolve the
session cookie through `getCurrentUser`, enforce roles/enrollment access, validate JSON with Zod,
perform Prisma reads/writes, and return stable JSON error codes. Mutating staff operations also
write audit events. Coding work and email delivery leave the request path through durable database
jobs and standalone workers.

## Baseline findings

- Existing feature branches 1–47 are represented in the current branch history, including auth,
  enrollment, assessments, progress, notifications, certificates, disputes, recovery, MFA, and
  private assets.
- The functional backlog still identifies external verification for storage/scanning, execution,
  email delivery, and deployment/E2E as pending; these require configured services and credentials.
- The frontend had one global stylesheet and page-local layout markup, but no shared authenticated
  navigation, responsive mobile header, skip link, or centralized navigation model.
- Baseline local checks before this branch: typecheck, lint, and Prisma validation passed. The first
  test invocation used an invalid Jest-style `--runInBand` flag for Vitest; the suite was then run
  with the repository's actual command after the changes.

## Safety boundaries

This modernization changes only frontend shell/style code, a tested navigation model, and project
documentation. No Prisma schema, API contract, worker, environment value, credential, or production
data was changed.
