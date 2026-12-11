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

### Applying feature database changes

After starting PostgreSQL, apply the idempotent marketplace, course-media, and question-bank
changes with `npm run db:apply:features`. This command does not reset the database or delete
records. The single-Super-Admin change in `prisma/changes/0051_single_super_admin.sql` is a
separate maintenance migration and should be applied only according to `docs/single-super-admin.md`.

### Single Super Admin provisioning

The only active roles are `SUPER_ADMIN` and `STUDENT`. Public signup always creates a student;
there is no Super Admin registration flow. Apply `prisma/changes/0051_single_super_admin.sql`
against a backup, then run `npm run db:bootstrap-super-admin` with `SUPER_ADMIN_EMAIL`,
`SUPER_ADMIN_NAME`, and `SUPER_ADMIN_PASSWORD` set through the deployment secret manager when a
new owner must be provisioned. The command is idempotent and refuses to guess when ownership is
ambiguous.

The database enforces one Super Admin with a partial unique index and protects the last account
from ordinary deletion or downgrade. See `docs/single-super-admin.md` for rollout, backup, and
recovery procedures.

## Email worker

Run the durable email worker in a second terminal:

```bash
npm run worker:email
```

The worker loads `.env` automatically, polls queued verification and recovery emails, and must
remain running while testing signup or password recovery. A provider-accepted email is not
guaranteed to appear in the inbox immediately; check the provider dashboard and spam folder if the
worker reports acceptance.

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

### Verify teacher catalog and enrollment flows locally

Run one development server with the local database schema applied. For temporary staff test
identities to log in, enable `DISABLE_MFA_FOR_TESTING="true"` in your local `.env` (development only).
Then run `npm run verify:catalog`. Optionally set `CATALOG_TEST_URL` to your local server address.

The check creates temporary coach, TA, super-admin and student identities with generated passwords.
It verifies draft creation/editing, publication permissions and parent-course publication, duplicate
slugs, invalid dates, capacity/waitlisting, learner approvals/suspension, archive/restore, stored
catalog page data and audit records. It refuses remote app/database hosts and production mode.
Finally it disables its identities, revokes their sessions, archives its test catalog records and
cancels its invitation outbox jobs. Audit history is retained; archived records use a QA prefix.
Existing demo cohorts, test accounts and their passwords are untouched.

- Branches: `feature/<issue>-<slug>`, `fix/<issue>-<slug>`, `chore/<issue>-<slug>`.
- Commits: Conventional Commits, e.g. `feat(auth): enforce one active session (#12)`.
- Every pull request links a GitHub Issue and includes tests, security impact, migration impact, and rollback notes.
- `main` is protected and deployable; production releases require CI and explicit approval.

## Documentation

Architecture and feature specifications will live under `docs/` and must be updated with behavior changes.

# Assessment verification

With the local development app and PostgreSQL running, use `npm run verify:assessments` to check coach authoring, admin publication, learner attempts, scoring, feedback release, and access rules. The script creates temporary local accounts and archived fixtures, then revokes their sessions and cancels reserved-address email jobs. It refuses production or remote app/database URLs. Quiz durations are suggestions until a server-enforced timer is implemented.

# Session progress verification

With the local development app and PostgreSQL running, use `npm run verify:sessions` to check class schedule, recording progress, scorecard updates and access after suspension. The script creates temporary local accounts and archived fixtures, and refuses production or remote URLs. It uses a ready database fixture; actual video upload, scanning and playback require configured storage and scanner services.
