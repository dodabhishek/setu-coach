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

## Demo learner dashboard

After applying the Prisma schema to a local PostgreSQL database and creating the local test student,
run `npm run db:seed:demo`. This explicitly adds five demo courses/cohorts and enrolls that test
student in three active cohorts, one pending cohort and one waitlisted cohort. It also adds real
scheduled/completed sessions, quizzes, attendance and review records for testing. Existing demo
records are preserved on repeated runs. The seed refuses remote databases and production mode.

Sign in as the test student and open `/dashboard`. Select a cohort card to change the workspace.
Active cohorts show stored class/assessment/scorecard data; other enrollment states show their
status with content locked. The 50% demo scorecard is a weighted score, not a completion percentage:
attendance and review are 100%, while quiz and coding scores are initially zero.

Demo records live in PostgreSQL, not the UI. New learners with no enrollment see an empty state.
Unpublished courses/cohorts are hidden, and unknown or unowned cohort IDs return 404.

## Engineering workflow

- Branches: `feature/<issue>-<slug>`, `fix/<issue>-<slug>`, `chore/<issue>-<slug>`.
- Commits: Conventional Commits, e.g. `feat(auth): enforce one active session (#12)`.
- Every pull request links a GitHub Issue and includes tests, security impact, migration impact, and rollback notes.
- `main` is protected and deployable; production releases require CI and explicit approval.

## Documentation

Architecture and feature specifications will live under `docs/` and must be updated with behavior changes.
