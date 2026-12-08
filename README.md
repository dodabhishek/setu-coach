# SetuCoach

Production-oriented cohort-based learning platform for the SetuCoach inaugural batch.

## Status

The repository foundation is initialized. The landing page, health endpoint, Prisma domain model,
HMAC webhook verification, RBAC primitives, and baseline tests are in place. Feature work proceeds
through GitHub Issues using short-lived branches and pull requests.

## Local setup

1. Install Node.js 22+ and PostgreSQL 16+.
2. Copy `.env.example` to `.env` and replace every placeholder.
3. Run `npm install`.
4. Run `npm run db:generate` and `npm run db:validate`.
5. Start the app with `npm run dev`.

## Engineering workflow

- Branches: `feature/<issue>-<slug>`, `fix/<issue>-<slug>`, `chore/<issue>-<slug>`.
- Commits: Conventional Commits, e.g. `feat(auth): enforce one active session (#12)`.
- Every pull request links a GitHub Issue and includes tests, security impact, migration impact, and rollback notes.
- `main` is protected and deployable; production releases require CI and explicit approval.

## Documentation

Architecture and feature specifications will live under `docs/` and must be updated with behavior changes.
