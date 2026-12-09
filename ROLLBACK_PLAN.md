# Rollback plan

1. Stop at the branch or revert the modernization commit(s); no database rollback is required.
2. Restore `src/app/layout.tsx`, remove `src/app/app-shell.tsx` and `src/lib/navigation.ts`, and
   revert the appended/updated rules in `src/app/globals.css`.
3. Run `npm run typecheck`, `npm run lint`, `npm test`, `npm run db:validate`, and `npm run build`.
4. Redeploy the previous known-good application artifact only after those checks pass.

The change is frontend-only: it does not alter Prisma migrations, API payloads, sessions, workers,
environment configuration, or production data. Existing documentation files can remain as audit
history even if the visual shell is reverted.
