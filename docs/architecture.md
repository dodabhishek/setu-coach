# Architecture

SetuCoach is a single-tenant, web-first cohort-learning platform. The initial application is a modular
Next.js TypeScript service backed by PostgreSQL through Prisma. The architecture keeps domain modules
inside one deployable application while isolating asynchronous work behind durable jobs.

## Initial boundaries

- Authentication/session module: login, MFA, one-active-session policy, recovery, suspension.
- Cohort module: courses, cohorts, enrollments, sessions, resources.
- Assessment module: quiz scoring and sandboxed Python execution.
- Accountability module: attendance, watch progress, scorecards, at-risk signals.
- Operations module: audit events, notifications, certificates, webhook processing.

Untrusted Python code must execute in an external sandbox. It must never run in the Next.js process,
have network access, or receive application secrets.
