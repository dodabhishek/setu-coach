# Implementation backlog

Continue through small PRs; merge after required CI passes. This checklist tracks complete user workflows, including UI and backend. Credentials and deployment choices may require operator input.

- [x] Course management: list/create/edit/publish/archive/restore
- [x] Cohort management: creation/list/detail/edit/publish/archive/restore
- [x] Session creation, draft/scheduled editing, and lifecycle controls
- [x] Learner enrollment roster, approvals/suspension/withdrawal, capacity waitlisting, and manual account setup invitations
- [x] Assignment management: list, draft editing, publishing, and submission review
- [x] Learner schedule and session detail pages (recordings/resources tracked separately below)
- [ ] Private resources/recordings (bounded direct upload, scanner-gated promotion, private download/playback UI implemented; live storage/scanner verification remains)
- [ ] Watch progress capture
- [ ] External coding worker (process, durable claims/tokens/results and recovery implemented; live provider/deployment verification remains)
- [x] Final coding submissions, hidden-test execution, rate/attempt limits, and protected learner result screens (live runner verification tracked above)
- [x] Learner scorecards/attendance history and paginated coach below-threshold view, with scoring/completion configuration
- [ ] Notifications (inbox/preferences, feedback/certificate email outbox and retry worker implemented; reminders and live delivery/bounce verification remain)
- [x] Certificate library, SVG download, public verification, staff issuance/revocation, and server-enforced eligibility
- [x] Staff feedback, learner attempt history, grade disputes/resolution with optional corrected scores, and inbox notifications
- [x] Account settings/sign-out, single-use password recovery, and mandatory staff/optional learner email MFA
- [ ] Integration/E2E tests and deployment verification

## Frontend modernization

- [x] Shared responsive application shell, role-aware navigation, design tokens, and accessibility
      focus/skip-link foundations (feature/48)
- [ ] Seeded browser QA across supported breakpoints and staging-backed critical journeys
