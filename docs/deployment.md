# Deployment strategy

This is a proposed path to staging and production; no hosting provider or external services have been configured yet. The current application is a lab, not a production-ready ranked service.

## Architecture and boundaries

| Component | Today | Target |
| --- | --- | --- |
| Shell | Vite build served by Node, with runtime `/config.json` and a CSP | HTTPS app origin, deployed independently with environment-specific configuration and equivalent security headers |
| API | Node HTTP service; editions, reservations and scores in process memory | HTTPS API origin, stateless instances backed by durable transactional storage |
| Game delivery | Node serves player, protocol, Phaser and versioned game files | Separate HTTPS game origin backed by object storage and a CDN; versioned assets retained indefinitely |
| Data and identity | Browser-provided guest ID and in-memory maps | Durable database and an identity/session design appropriate to the desired ranking integrity |

The browser needs three distinct origins using the same scheme. The shell calls the API, embeds the game origin, and owns API access; the player and scenes stay on the game origin. Preserve the current CSP, iframe sandbox, exact-origin CORS, MIME types, `nosniff`, and cache policies when moving these responsibilities to managed services. `/config.json` and player configuration are environment-specific and must not be cached as immutable. Versioned game and Phaser URLs are immutable; uploading different bytes to an existing URL must fail. Retain old versions through shell and API rollbacks and for historical editions.

The lab launcher binds three ports and reads game releases from its local filesystem. It is useful for integration checks, but it is not a ready-made deployment to a single-port platform or a static CDN. The shell config, player config, Phaser distribution, shared protocol, release descriptors, and API catalog all need an explicit build or publishing mechanism. A provider choice is needed before implementing those adapters.

## Required work before public ranked play

1. Choose the hosting provider, domains, environments, database, identity approach, and ownership of secrets and billing. Create separate staging and production resources and scoped deployment identities.
2. Persist pinned editions, attempts, reservation idempotency keys, and completion results. Enforce the three-attempt limit and idempotency with database constraints and transactions across concurrent API instances. Preserve the edition and game version used by existing attempts. Define migrations, backups, restore tests, retention, and recovery objectives.
3. Replace trust in browser-supplied guest IDs with an appropriate identity/session model. Define abuse controls and acceptable ranking integrity: replaying client-submitted evidence alone does not prove legitimate play. Add rate limits and operational monitoring appropriate to the chosen service.
4. Build deployment artifacts for the shell, API, and game origin. Generate origin-specific configuration and headers; publish assets before deploying a catalog or API that references them. Verify release integrity and reject overwrites. Define a rollback that leaves already-published immutable assets available.
5. Add provider-specific deployment workflows using short-lived, least-privilege credentials where supported. Run schema migrations with a backwards-compatible rollout strategy, deploy staging, and run smoke and browser checks against the actual origins. Promote a tested artifact to production with a protected environment and a documented rollback.
6. Set up health checks, structured logs, alerts, and monitoring for API errors, latency, storage, asset delivery, and failed releases. Establish incident ownership and recovery procedures.

## CI and release gates

GitHub Actions runs `npm ci`, `npm run check`, and the request-level smoke test against a fresh, built lab on pushes and pull requests. The smoke test creates a disposable guest and score in that process's memory. It does not verify production infrastructure, database concurrency, security, or gameplay rendering. Follow the browser acceptance and Phaser release checks in the README and `docs/phaser-standards.md` for relevant changes.

Before enabling deployment, add integration tests for the chosen storage and concurrent reservations, release-publishing checks, and staging smoke checks that use isolated test data. The existing smoke script assumes lab behavior and adds a score, so it must not be pointed at a public production leaderboard without adaptation. Browser acceptance must exercise the deployed shell, API, iframe, CSP, CORS, and game assets on their actual origins.

## Open decisions

- Provider and services for compute, database, static hosting, CDN, DNS, and observability; expected traffic and budget.
- Staging-first rollout, custom domains, and how environments and access are managed.
- Guest versus authenticated play, anti-abuse requirements, and whether rankings must resist determined cheating.
- Release ownership, promotion and approval policy, data retention, backup and recovery targets.
