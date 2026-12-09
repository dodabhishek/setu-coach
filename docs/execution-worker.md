# External execution worker

The worker submits code only to a private, isolated Judge0 deployment. Run it separately from the Next.js web process. The runner must enforce disabled networking and CPU, memory, process and file limits. No application secrets should be passed into executed programs.

For an existing database matching the previous schema, apply `prisma/changes/0040_execution_worker.sql` once using your database migration process, then run `npm run db:generate`. For a fresh development database, apply the full Prisma schema. This repository does not yet have a baseline Prisma migration history; do not run the additive SQL against an empty database.

Set DATABASE_URL, EXECUTION_PROVIDER_URL (HTTPS), and EXECUTION_PROVIDER_TOKEN in the worker environment. Run `npm run worker:execution`; use `npm run worker:execution -- --once` for one claim. Environment variables must be supplied by the process supervisor; the command does not load .env automatically. Rotate the provider token in the secret manager and restart workers to pick up the replacement.

Each submission has an expiring worker claim. Each test records dispatch intent before contacting the provider, then saves its token. Restarted workers poll saved tokens. A dispatch with no saved token is considered ambiguous and ends in ERROR rather than replaying source. Read-only polling failures back off and retry until the submission's 30-minute deadline. Finished result output is capped at 64,000 characters. Monitor terminal ERROR/TIMEOUT submissions and process failures.

The worker supports visible-test runs and final hidden-test runs. The final submission endpoint and learner result retrieval are separate integration work; queued visible runs can be processed now.
