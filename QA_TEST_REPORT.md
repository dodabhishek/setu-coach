# QA test report

Date: 2026-12-09  
Final branch: `main` (merged from `feature/48-frontend-modernization`)

## Automated checks

- Navigation model: 3 tests passed.
- Full Vitest suite: 43 files and 94 tests passed after the branch changes.
- TypeScript: passed after the shell integration fix.
- ESLint: passed after the shell integration fix.
- Prisma schema validation: passed at baseline.
- Build: passed; Next.js generated all 26 static pages and the complete route manifest.
- Bundle measurement: the post-change build reports 103 kB shared first-load JavaScript. A true
  before/after Core Web Vitals comparison is unavailable because no browser baseline was captured.

## Local HTTP smoke

- `/` — 200
- `/login` — 200
- `/dashboard` — 200 (unauthenticated fallback)
- `/api/v1/health` — 200
- `/api/v1/auth/me` — 401 without a session, as expected
- Security middleware headers observed: CSP, permissions policy, referrer policy, `nosniff`,
  `DENY` framing, and request ID.

## Route sweep findings

- Static/public pages returned 200 or the expected unauthenticated 307 redirect to `/login`.
- `/api/v1/health/ready` returned 503 because the local PostgreSQL credentials in `.env` are not
  accepted by the configured database server.
- An unauthenticated certificate verification request produced a 500 carrying
  `PrismaClientInitializationError` for the same invalid database credentials. This is an
  environment blocker requiring corrected local/staging database configuration; `.env` was not
  modified and no credentials were exposed.

## Browser verification boundary

No seeded account or running PostgreSQL-backed application session was available during the audit,
so authenticated browser interaction, axe-core, console/network inspection, Core Web Vitals, and
cross-browser screenshots are explicitly unverified rather than claimed as passing. The CSS includes
responsive breakpoints for 375/390, 768, 1024, 1440, and 1920 layouts; those breakpoints still need
runtime confirmation against the deployed app.

## Known external verification

Storage/scanner, code execution provider, email provider, and deployment CI require configured
external services. Their local worker/domain tests remain useful but are not a substitute for a
staging integration run.
