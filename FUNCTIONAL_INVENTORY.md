# SetuCoach functional inventory

Status vocabulary: **implemented** means the repository contains the workflow; **external verify**
means local code exists but live provider/deployment evidence is still required.

| Feature                                                      | Role                         | Frontend routes                              | Backend/API and status                                                  | Regression risk / test strategy                         |
| ------------------------------------------------------------ | ---------------------------- | -------------------------------------------- | ----------------------------------------------------------------------- | ------------------------------------------------------- |
| Authentication, sessions, recovery, MFA                      | All; privileged MFA required | `/login`, `/reset-password`, `/settings`     | `/api/v1/auth/*`, `/api/v1/me/mfa`; implemented                         | High; auth unit and route tests plus staging login flow |
| Learner dashboard and schedule                               | Student                      | `/dashboard`, `/sessions`, `/sessions/[id]`  | Prisma reads, session access rules, asset download; implemented         | High; auth/access tests and responsive smoke            |
| Courses and catalog                                          | Super admin/coach            | `/admin/courses`                             | `/api/v1/courses*`; implemented                                         | Medium; route tests and role checks                     |
| Cohorts and sessions                                         | Super admin/coach/TA         | `/admin/cohorts`, `/admin/cohorts/[id]`      | `/api/v1/cohorts*`, sessions, enrollment APIs; implemented              | High; lifecycle and authorization tests                 |
| Enrollment and invitations                                   | Staff/student webhook        | Admin cohort views                           | `/api/v1/cohorts/[id]/enrollments*`, webhook; implemented               | High; transaction, capacity, idempotency tests          |
| Assignments and authoring                                    | Staff                        | `/admin/assignments*`                        | Assignment CRUD/publish APIs; implemented                               | High; route tests and form validation                   |
| Quiz assessments                                             | Student/staff                | `/assignments/[id]`                          | Quiz submit and scoring APIs; implemented                               | High; scoring tests and submission flow                 |
| Coding assessments                                           | Student/staff                | `/assignments/[id]`                          | Run/final submit, queue, provider polling; implemented, external verify | Critical; sandbox tests and staging provider test       |
| Attendance and scorecards                                    | Student/staff                | `/progress`, admin progress                  | Reconciliation and scorecard APIs; implemented                          | High; domain tests and role/access tests                |
| Certificates                                                 | Student/staff/public         | `/certificates`, `/certificates/verify/[id]` | Issue/revoke/download/verify APIs; implemented                          | Medium; eligibility and verification route tests        |
| Notifications and email                                      | Student/staff                | `/notifications`                             | Inbox/preferences and email jobs; implemented, external delivery verify | High; worker tests and staging delivery/bounce test     |
| Private resources and recordings                             | Student/staff                | Session detail/admin cohort assets           | Presigned upload/download/scanner gate; implemented, external verify    | Critical; upload authorization and scanner integration  |
| Grade feedback and disputes                                  | Student/staff                | Assignment history/admin review              | Feedback/dispute APIs; implemented                                      | High; route tests and unauthorized access tests         |
| User management, payments, forums, learning paths, analytics | Not present                  | None                                         | No repository implementation found                                      | Out of current scope; do not add silently               |

## Shared frontend change

Authenticated pages now receive a role-aware sidebar on desktop and a compact mobile header. The
navigation model only points to routes present in the repository, so the redesign does not add dead
links or invent unsupported product features.
