# Contributing

## Branches

Create a short-lived branch from `main` using `feature/123-short-description`, `fix/123-short-description`,
`docs/123-short-description`, or `chore/123-short-description`.

## Commits

Use Conventional Commits with a meaningful scope. Keep commits small and explain why in the body when
the change is non-obvious.

## Pull requests

Link the GitHub Issue, describe behavior changes, list verification commands, call out migrations and
security implications, and include rollback notes. Do not merge with failing required checks.

## Quality bar

Run `npm run format:check`, `npm run typecheck`, `npm test`, and `npm run build` before requesting review.
