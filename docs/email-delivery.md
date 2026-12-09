# Email delivery

Password recovery, signup verification, and coach-application confirmation emails are encrypted in the outbox using AUTH_SECRET. Web and email worker processes must share that secret. Rotating it requires draining or invalidating queued encrypted messages first; affected users can request new links. Security messages do not honor optional learning-reminder preferences.

Apply `prisma/changes/0043_email_jobs.sql` once to an existing previous-schema database, then regenerate Prisma. For a fresh development database, apply the full Prisma schema. This is an additive upgrade, not a baseline migration.

Set DATABASE_URL, EMAIL_PROVIDER_TOKEN (Resend API key), and EMAIL_FROM (verified sender) in the worker environment. Run `npm run worker:email`; add `-- --once` for one claim. The command does not load .env automatically. Live sends require configured provider credentials and are not part of unit testing.

Jobs snapshot the recipient, subject, and text, then use a stable provider idempotency key. Retries stop after six attempts or 23 hours from first dispatch, before Resend's 24-hour key expiry. ACCEPTED means accepted by the provider, not proof of inbox delivery; delivery/bounce webhooks remain deployment integration work. Monitor FAILED jobs and process errors. Do not replay a failed job after the provider deduplication window without checking provider logs first.

Feedback and certificate emails respect learning-reminder preferences. Security/recovery messages will use a separate mandatory path. Keep the verified sender unchanged while pending jobs are retried, and rotate API keys by restarting workers.
