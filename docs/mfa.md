# Email MFA

Apply `prisma/changes/0046_email_mfa.sql` once to an existing previous-schema database, then regenerate Prisma. Staff sessions created before this upgrade lack MFA proof and must sign in again. Student sessions also require proof after the learner enables MFA.

Staff sign-in always requires a code delivered by the configured email worker. Learners can enable/disable the additional step using their current password in Settings; changing that preference revokes all sessions. Codes expire after ten minutes, permit five verification attempts, and are single-use. Sending is limited to five challenges per account per 15 minutes after password verification. New challenges invalidate earlier codes. Password recovery invalidates all outstanding authentication challenges and sessions.

Configure the email worker, sender, and shared AUTH_SECRET before rollout or staff cannot sign in. Codes are encrypted at rest in EmailJob; challenges store only hashes. This implementation uses email verification, not authenticator-app TOTP or hardware keys. Live email delivery and complete browser sign-in verification remain rollout requirements.
