# Implementation backlog

Continue through small PRs; merge after required CI passes. This checklist tracks complete user workflows, including UI and backend. Credentials and deployment choices may require operator input.

- [ ] Course management (list/create/publish shipped in PR #25; editing and archiving remain)
- [ ] Cohort management (creation/list/detail implemented; editing and lifecycle remain)
- [x] Session creation, draft/scheduled editing, and lifecycle controls
- [ ] Learner enrollment approvals and management (roster, approval/suspension/withdrawal implemented; manual invitations remain)
- [ ] Assignment management (list, publishing, and submission review implemented; editing remains)
- [x] Learner schedule and session detail pages (recordings/resources tracked separately below)
- [ ] Resource upload/private storage and recording access
- [ ] Watch progress capture
- [ ] External coding worker, durable jobs/tokens, results and safe recovery
- [ ] Final coding submissions, hidden tests and learner result screens
- [x] Learner scorecards/attendance history and paginated coach below-threshold view, with scoring/completion configuration
- [ ] Notifications (inbox/read controls/preferences UI implemented; event integration and email delivery remain)
- [x] Certificate library, SVG download, and public verification UI
- [ ] Grading (staff feedback, learner attempt history, and feedback notifications implemented; grade changes and disputes remain)
- [ ] Account management (profile/timezone settings and sign-out UI implemented; MFA/password recovery remain)
- [ ] Integration/E2E tests and deployment verification
