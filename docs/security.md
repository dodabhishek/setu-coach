# Security Baseline

- HMAC SHA-256 verifies enrollment webhooks over the raw request body.
- Provider event IDs and timestamps prevent duplicate processing and replay.
- Session tokens are stored hashed and previous sessions are revoked on new login.
- MFA is mandatory for privileged roles.
- Learner content is cohort-scoped; staff access is role- and assignment-scoped.
- Uploads use allowlists, size limits, private storage, and malware scanning.
- Python execution is isolated, network-disabled, resource-bounded, rate-limited, and never runs in-app.
- Logs are structured and redacted; audit events cover security and academic mutations.
