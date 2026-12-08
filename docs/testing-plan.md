# Testing Plan

## Required checks

- Unit tests for domain rules, HMAC verification, scoring, thresholds, and RBAC.
- Integration tests for Prisma repositories, webhook idempotency, enrollment transactions, and authorization.
- End-to-end tests for onboarding, session access, quiz submission, coding submission, grading, and disputes.
- Security tests for replayed webhooks, stale sessions, cross-cohort access, unsafe uploads, and sandbox abuse.
- Synthetic data only in local, preview, and staging environments.

## Release gate

Critical-path failures block release: authentication, authorization, enrollment, assessments, attendance,
notifications, migrations, and security checks.
