# Regression test matrix

| Journey                         | Automated evidence                       | Manual/staging evidence                     | Status                                                     |
| ------------------------------- | ---------------------------------------- | ------------------------------------------- | ---------------------------------------------------------- |
| Public landing and login render | Next build/typecheck + local HTTP smoke  | Browser smoke at 375/768/1440               | Build and HTTP smoke verified; visual browser pass pending |
| Student navigation              | `src/lib/navigation.test.ts`             | Click every shell link with seeded student  | Model verified; browser blocked without DB/account         |
| Staff navigation                | `src/lib/navigation.test.ts`             | Verify TA vs coach/admin visibility         | Model verified; browser blocked without DB/account         |
| Enrollment and cohort access    | Existing cohort/enrollment tests         | Role and direct URL checks                  | Automated coverage present                                 |
| Quiz/coding submissions         | Existing assessment/execution tests      | Staging provider workflow                   | Local automated coverage present; provider external verify |
| Progress and certificates       | Existing progress/certificate tests      | Learner completion workflow                 | Automated coverage present                                 |
| Notifications/email             | Existing notification/email worker tests | Delivery, retry, bounce                     | Worker logic tested; provider external verify              |
| Private resources               | Existing storage tests                   | Upload, scan, download/video playback       | Logic tested; AWS/scanner external verify                  |
| Responsive UI/accessibility     | CSS/type/lint/build checks               | axe, keyboard, console/network, screenshots | Requires browser session and valid DB-backed seeded app    |
