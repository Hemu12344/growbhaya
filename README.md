# Growbhaya

Growbhaya serves local merchants, established businesses and agencies from a shared platform. The live frontend runs on AWS Amplify. The live API and workers run on Render. Treat any branch preview as a test build. Production approval requires evidence from both services.

[Audit and roadmap](docs/adaptive-roadmap.md) · [Phase 2 verification and rollback](docs/phase-2-verification.md) · [Simple Mode pilot](docs/simple-pilot.md) · [Commerce pilot](docs/commerce-pilot.md) · [Production checks](docs/production-hardening.md)

## Where to make a change

| Responsibility | Source of truth | Contract |
|---|---|---|
| Public pages, account, dashboard | client/src/App.jsx, client/src/src/pages, client/src/DashboardLayout.jsx | Mode and language change presentation. They never authorize requests or change plan rights. |
| Browser API and sessions | client/src/src/services/api.js, client/src/src/context, server/src/config/clientOrigins.js | Use exact origins. Do not apply stale responses after session or workspace changes. |
| Service and security | server/src/app.js, server/src/middleware, server/src/server.js | Raw-body callbacks run before JSON decoding. Private requests require active membership and role checks. Workers start with the service. |
| Business data and workspaces | server/src/models, server/src/controllers/business.controller.js, server/src/routes/experience.js | One profile per business. Derive workspace from verified identity. Legacy embedded models also live in route and service modules. |
| Merchant commerce | server/src/routes/presence.js, server/src/services/store*.js, server/src/routes/storePayments.js | Server pricing and stock, scoped references, explicit owner settings and independent merchant credentials. |
| Platform billing | server/src/controllers/billing.controller.js, server/src/config/entitlements.js | Keep subscription money separate from shop sales. Reconcile against the provider and apply one grant per paid order. |
| Discovery and growth | server/src/services/crawler, server/src/services/ai, server/src/jobs, server/src/services/usage.services.js | Preserve evidence and quotas. Untrusted site or model output cannot authorize writes. |

The root package builds the Amplify artifact from client/. Use the nested lockfiles. AI/, AI.zip and legacy text exports are outside the active builds.

## Development

Use Node 24 and a local MongoDB replica set. Install dependencies with `npm ci --prefix client` and `npm ci --prefix server`. Configure server/.env from server/.env.example with a disposable database, a development-only JWT secret and an exact CLIENT_URL. Keep payment and messaging flags off. Run `npm run dev --prefix server` and `npm run dev --prefix client` in separate terminals. Do not start workers against a customer database for development.

## Change and release

Group work by user journey. Keep UI, API authorization, persistence, provider adapters and fixtures independently testable. Add optional fields or new collections before changing readers. Maintain the previous API contract until outstanding jobs, checkouts and older clients are accounted for. Record feature switches, failure recovery and the affected workspace scope in the release notes.

Run the [full checks](.github/workflows/grovaya.yml), [dependency review](.github/workflows/release-dependency-audit.yml) and [isolated fixtures](.github/workflows/launch-readiness.yml). Record the exact revisions under test. Review outstanding gates before merging. The production branch can trigger independent deployments.

See [Advanced client reports and catalogue visit measurement](docs/agency-review.md) for pilot access, sharing, tests and rollback.
