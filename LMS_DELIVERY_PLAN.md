# SetuCoach LMS delivery plan

Updated: 2026-12-09. Status is based on source inspection and observed tests, not the presence of UI alone.

## Current evidence

- Next.js App Router, Prisma/PostgreSQL, four roles: student, TA, coach, super admin.
- 43 test files / 95 tests passed at audit start. These are primarily domain and mocked route tests, not browser or live provider verification.
- Implemented: password/session/recovery/MFA, course/cohort/session management, invitations and enrollment transitions, quiz scoring, coding queue, attendance/scorecards, certificates, notifications, feedback and disputes, private asset workflows.
- Existing shared LMS navigation and responsive layout have been exercised in the local student browser. Full role/breakpoint coverage is still pending.
- Local database and test accounts exist; database provisioning currently uses a temporary directory and must become reproducible and persistent before deployment.
- Local main contains eight previously unpushed commits; the foundation PR also reconciles that existing work with remote main. It is a baseline delivery, not a newly isolated backend feature.

## Confirmed gaps

- Dashboard findings at audit start: hardcoded samples, one enrollment only, pending content exposure, missing already-started live sessions, and server-timezone dates. Corrected in the database-backed student dashboard feature: owned published enrollments, status gating, live/upcoming selection and learner-timezone formatting.
- Authentication finding at audit start: login sent teachers and TAs to `/dashboard`; logout did not report HTTP/network failure. Corrected in the role-aware authentication feature below.
- Public signup currently uses a mailto link and an unverified contact address; public registration is not implemented. Enrollment is invitation-based.
- Watch-progress capture is unfinished. Existing scorecards can therefore show zero recording-review progress.
- Storage/scanner, execution provider, email delivery/bounce, reminder scheduling, and deployment integration need live verification.
- Global CSS contains obsolete navbar and duplicate shell styles; reduce these after the baseline has regression coverage.
- No comprehensive browser journey suite; loading/error/empty states and responsive consistency need per-page review.

## Delivery sequence

Each numbered item is a separate feature branch and PR. Start the next after the preceding PR is merged and main is updated. A feature is complete only after its acceptance criteria and required CI pass.

1. `feature/lms-workspace-foundation`: preserve and deliver existing homepage, LMS sidebar, desktop layout fix, nonce CSP, isolated dev output, and local-only MFA testing control. Verify full existing suite, formatting, lint, types, build, and database schema; exclude `.env`, credentials, generated files, and local database data from the commit. This captures existing work; sample dashboard remains explicitly unfinished.
2. `feature/role-aware-auth-navigation`: student lands in learning dashboard; coach/TA/admin land in teaching dashboard after password or MFA login. Session failure must not claim successful login. Logout clears session and redirects only on success, showing retryable failure. Tests cover all roles, MFA restrictions, session identity and logout revocation. Verify local student/teacher login and anonymous denial.
3. `feature/database-backed-student-dashboard`: remove runtime fixtures; list only the student's real enrollments; handle pending/waitlisted/active/completed distinctly; choose a cohort through an ownership-validated parameter; show only authorized published content, correct live/upcoming sessions and real metrics. Keep pending content locked. Use user timezone. Seed five clearly named demo cohorts only through an explicit development script, never production fallback. Tests cover cross-user IDs, status gating, zero data, live timing, metrics and timezone; compare UI with database records.
4. `feature/lms-course-cohort-management`: finish teacher create/edit/validate journeys, publish permissions, enrollment approvals, capacity and duplicate handling. Verify database persistence, student/TA forbidden writes, coach/admin differences, and UI refresh after mutations. Redesign as LMS catalog and roster pages.
5. `feature/lms-assessment-workspace`: student assessment list and status, quiz attempts/feedback/history, coach authoring/review, proper pending/late/empty/error UI. Verify scores and attempts against stored submissions and hidden answer protection. Coding provider tests remain a separate live integration gate.
6. `feature/lms-session-recording-progress`: schedule/detail in learner timezone, session lifecycle, authorized resource/recording access, recording-progress capture and scorecard updates. Verify access after suspension and actual stored watch progress; test uploads/downloads with configured storage/scanner.
7. `feature/lms-progress-certificates`: reconcile attendance, quiz/coding/watch inputs and thresholds with displayed progress, eligibility and certificate issuance/revocation/public verification; test boundary values and ownership.
8. `feature/lms-notifications-delivery`: real unread counts, read/preferences behavior, feedback/enrollment/certificate events, reminders, outbox retries; verify UI state and database state plus provider delivery/bounce in staging.
9. `feature/lms-release-verification`: consistent loading/error/empty states; remove obsolete CSS; keyboard/accessibility and screenshots at 390/768/1440/1920; persistent development seed/reset instructions; deployment/worker monitoring and critical end-to-end journeys.

## Definition of done for every feature

- UI uses LMS terms and only implemented destinations; no dead buttons or fabricated counts.
- Correct data is enforced in server queries and APIs, including ownership, role, enrollment and publish status. Client hiding alone is insufficient.
- Verify happy path, validation, unauthorized/forbidden access, empty data, mutation failure/retry and stored data after writes.
- Add focused behavioral tests for the feature; run full tests, formatter, lint, Prisma validation, typecheck and production build before merge.
- Perform relevant authenticated browser journey and responsive inspection. Record what was actually tested and any external blocker; do not label blocked live integrations complete.
- Push feature branch, open PR, wait for GitHub CI, fix failures on that branch, merge only when green; retain the branch for traceability. Record PR/checks/remaining work here.
- Never commit `.env`, session cookies, test passwords, provider secrets, generated output or database data. Test identities are provisioned locally, not included in public PR descriptions.

## Delivery log

- Audit baseline: 95/95 tests passed. Foundation and first auth feature are the initial delivery scope; subsequent features follow the sequence above.
- Foundation delivered in [PR #48](https://github.com/dodabhishek/setu-coach/pull/48), merged after GitHub CI passed. Local format, lint, schema validation, types and build passed.
- Role-aware authentication: 46 test files / 113 tests passed, plus format/lint/typecheck/build. Live local database HTTP journeys verified student to `/dashboard`, coach to `/admin`, successful logout and 401 for each revoked session. Student course-creation API request returned 403. Existing MFA verification route tests remain green; new policy tests ensure production/test cannot use the development bypass. Full browser form interaction and live MFA email delivery remain pending; native browser inspection alone is not a passing browser journey.
- Database-backed student dashboard: 19 new loader/rendering tests; full suite 48 files / 132 tests. Local seed verified twice: five unique enrollments, no duplicates. Database-backed checks confirmed 100% attendance, 100% review and a 50% weighted score; pending/waitlisted/foreign selections returned no protected data. Authenticated HTTP rendering returned 200 for owned selections and 404 for unknown or duplicate query parameters. Native browser inspection confirmed seeded data in the teacher roster; automated student browser interaction was interrupted by concurrent user activity, so breakpoint screenshot verification remains pending. Demo records are explicit local seed data and never a production fallback.
- Teacher course/cohort management: LMS catalog/roster cards, search/status/course filters, real enrollment and capacity summaries, clear coach/admin/TA capabilities, and dates in staff timezone. Creation is transactional and audited with duplicate/outage error handling; cohort publication requires a published parent course. The teacher overview now avoids cramped action/header layout, excludes archived pending work, and hides TA authoring links. Added route/domain/rendering coverage plus `npm run verify:catalog`: the actual local HTTP/database journey passed create/edit/publish/archive/restore, duplicate/invalid inputs, role denial, waitlisting, approvals/suspension, capacity conflict and persisted UI data with 15 audit events. Temporary identities are disabled and QA records archived afterward. Full browser interaction/breakpoint verification remains pending; native navigation inspection stalled, so it is not counted as a passing browser flow.
- Teacher management validation: full suite 53 files / 174 tests (42 new), format, lint, schema validation, types and production build passed. The local `verify:catalog` integration command is opt-in and documented in README; it is not silently run against CI or production databases.
- Student assessment workspace: published assessments from active enrollments now have a searchable, filterable list with cohort/type/status, real final-attempt counts and scores, learner timezone dates, and honest empty/closed states. Detail, quiz submission, coding queue and history enforce published parent course/cohort access. Quiz submissions validate every selected option, enforce attempt limits in a serializable transaction, and withhold answer keys until feedback release. Quiz and coding workspaces show attempt availability and retryable load failures; duration is labeled suggested because no server timer is enforced. Existing coach authoring/review and administrator publication passed a local HTTP/database journey with temporary identities; concurrent submissions respected the limit, scores matched stored records, released feedback appeared in history, and suspension/archive access was revoked. Full browser interaction and responsive screenshot verification remain pending because the native browser was under concurrent user control. Live coding execution remains a separate provider gate.
