# Frontend modernization plan

## Completed in this branch

1. Established a shared design-token layer for surfaces, borders, type color, radii, shadows, focus
   rings, and responsive breakpoints.
2. Added `AppShell`, a server-rendered authenticated shell with role-aware navigation, user identity,
   skip-to-content support, and a mobile header.
3. Added a typed navigation model and tests for student, TA, and coach/admin destinations.
4. Improved cards, buttons, focus states, auth surfaces, spacing, hover feedback, and mobile layout
   behavior without changing page data fetching or API contracts.

## Follow-up work

- Add a browser-driven visual baseline once a seeded database and test accounts are available.
- Add component-level loading/error/empty states to the highest-traffic admin tables.
- Add a dark theme only after product color tokens and contrast are approved; the current palette is
  intentionally light and WCAG-oriented.
- Validate full browser journeys against staging for provider-backed resources, code execution, and
  email delivery.
