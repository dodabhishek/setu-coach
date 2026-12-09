# Implementation backlog

Continue through small PRs; merge after required CI passes. This checklist tracks complete user workflows, including UI and backend. Credentials and deployment choices may require operator input.

- [x] Course management: list/create/edit/publish/archive/restore
- [x] Cohort management: creation/list/detail/edit/publish/archive/restore
- [x] Session creation, draft/scheduled editing, and lifecycle controls
- [ ] Learner enrollment approvals and management (roster, approval/suspension/withdrawal implemented; manual invitations remain)
- [x] Assignment management: list, draft editing, publishing, and submission review
- [x] Learner schedule and session detail pages (recordings/resources tracked separately below)
- [ ] Resource upload/private storage and recording access
- [ ] Watch progress capture
- [ ] External coding worker (process, durable claims/tokens/results and recovery implemented; live provider/deployment verification remains)
- [x] Final coding submissions, hidden-test execution, rate/attempt limits, and protected learner result screens (live runner verification tracked above)
- [x] Learner scorecards/attendance history and paginated coach below-threshold view, with scoring/completion configuration
- [ ] Notifications (inbox/preferences, feedback/certificate email outbox and retry worker implemented; reminders and live delivery/bounce verification remain)
- [x] Certificate library, SVG download, public verification, staff issuance/revocation, and server-enforced eligibility
- [x] Staff feedback, learner attempt history, grade disputes/resolution with optional corrected scores, and inbox notifications
- [ ] Account management (profile/timezone settings and sign-out UI implemented; MFA/password recovery remain)
- [ ] Integration/E2E tests and deployment verification
