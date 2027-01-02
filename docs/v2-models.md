# Growbhaya V2 · Model integration

**Review build only.** No key, price, provider activation, subscription change or live customer test is included. A ChatGPT subscription does not fund API calls. Each provider needs its own server-side account and model access.

## Key inventory

| Provider | Server secret | Exact model identifier | Request type |
|---|---|---|---|
| Google Gemini | GEMINI_API_KEY | GEMINI_MODEL | generateContent |
| OpenAI | OPENAI_API_KEY | OPENAI_MODEL | Responses |
| Anthropic Claude | ANTHROPIC_API_KEY | ANTHROPIC_MODEL | Messages |
| Perplexity | PERPLEXITY_API_KEY | PERPLEXITY_MODEL | Agent, tools disabled |

Start with one provider in an isolated, approved test workspace. An account for all four is optional. Check model availability, supported API type, retention terms, currency conversion, current rates and provider-side spending limits before any paid test. Never paste a key into a chat, browser, Git repository, screenshot or VITE variable.

## Prepare the server without spending

1. Put `AI_PROVIDER_MODE=hold` on the isolated API and workers **before** storing keys. This blocks calls through the shared spending service and the startup model probe. An unset variable preserves the old deployment's behavior, which can include unmetered calls. Use separate test credentials and no production database or payment, email or phone configuration.
2. Add the selected secret and model ID to the server secret manager. Configure `AI_SPEND_WORKSPACES` with the approved staging workspace ID. Each list uses comma-separated workspace IDs. A wildcard is rejected outside unit tests.
3. Configure `AI_SPEND_POLICY` as versioned JSON. Use a replica set for atomic reservations. No sample prices are supplied. Use positive integer **paise**, calibrate rates including any fixed overhead, and match model IDs exactly.

| JSON property | Expected values |
|---|---|
| version | Short version of approved rate sheet |
| plans and planTokens | Two maps keyed by trial, starter, growth, agency or enterprise. Each sets a workspace's UTC monthly money or token ceiling |
| providers and providerTokens | Two maps keyed by gemini, openai, claude or perplexity. Each sets a shared UTC monthly money or token ceiling |
| rates | Map keyed by provider/model. Each entry has input and output in paise per million tokens and fixed in paise per attempt |

4. Enable only the pilot scopes being evaluated. Lists ending in PROVIDERS control eligible providers and their order. Use provider IDs from the table above in lowercase with claude for Anthropic. Keep `AI_WEB_GROUNDING` off. Web search is outside this rate model.

| Task | Enrollment | Selection |
|---|---|---|
| Setup suggestions | AI_SETUP_WORKSPACES | AI_SETUP_PROVIDERS, first eligible provider |
| Owner-approved tracker suggestion | AI_WORKFLOW_WORKSPACES | AI_WORKFLOW_PROVIDERS, verified owners only |
| Store layouts for verified owners | AI_STORE_WORKSPACES | AI_STORE_PROVIDERS |
| Paid website draft | AI_WEBSITE_WORKSPACES | AI_WEBSITE_PROVIDERS |
| Growth priorities and content | AI_GROWTH_WORKSPACES | AI_GROWTH_PROVIDERS, separate approval for each action |
| Existing local design comparison | DESIGN_STUDIO_WORKSPACES | Approved local onboarding, simple setup and design access also required |
| Additional Claude and Perplexity scan models | AI_SCAN_EXTENSIONS_WORKSPACES | Plan eligibility and separate scan action |
| Additional Studio writing models | STUDIO_EXTENSIONS_WORKSPACES | Requires scan extension enrollment for those providers as well |

5. In the server directory run `node scripts/model-check.mjs` with the intended environment injected. The script does not load a dotenv file, send traffic or print key values. It should still flag metered mode while held. The restricted Operations screen covers Growth configuration. Configuration checks cannot confirm API balance, access, response quality, active provider pause status or a workspace's current remaining quota.
6. Only after approval, switch that isolated API and workers to `AI_PROVIDER_MODE=metered`. Unenrolled transport calls are denied. Re-run the diagnostic. Keep production settings unchanged. Test one consented synthetic example per task and language. Check the specific model, timeout, cost, token counts, content safety and provider receipt, then run failure and suspension checks. Reconcile unknown outcomes before resubmitting. Stop by restoring hold on every process. Retain the ledger, provider receipts and restrictions.

## What the customer controls

The review defaults offer at most one provider on trial or Starter, two on Growth and four on Max or Enterprise for Growth AI. Max uses the existing agency plan identifier. Full website drafts start at Starter. Verified trials retain a single eligible Studio writer and manual editing. These are maximum choices, not daily quotas or final commercial promises. Setup uses one eligible provider. Existing plan allowances, daily attempts, successful draft credits, provider and workspace limits apply independently.

The customer confirms the provider and purpose for a new routed request. Recheck eligibility on each request. Reject a changed model, missing budget or invalid result. Keep public profile facts separate from lead contacts. The advisor receives temporary task labels. Generated copy remains a suggestion. No publishing, charging, contacting customers or granting access follows a model response. Pattern checks reduce obvious private inputs but cannot detect every sensitive fact. The owner should inspect the fields before sending.

The spending ledger reserves estimated usage before transport. Missing usage or an unknown result retains the hold for review. A failed attempt can still consume a daily slot. Reconcile uncertain amounts against the provider's record in Operations. A paused provider must be reviewed before resuming.

## Evidence and remaining checks

Run `NODE_ENV=test node scripts/model-routing-fixture.mjs` in server with a disposable local MongoDB replica set named rs0. The script uses generated keys and replacement transports. The separate commercial fixture covers concurrency, holds, pause, reconciliation and tenant separation. The four new drafting and guidance routes do not replace every legacy adapter or constitute a live provider certification. Real multilingual quality, measured margins, terms, production isolation and customer acceptance still require separate review.

## Website design review

The same scoped website draft call can return two design options on Starter, three on Growth and four on Max or Enterprise. Each approved layout changes a bounded section order, typography and palette. Only existing enabled content is displayed. Suggested photography is a brief for the owner. There is no image-generation call or additional layout fee. The editor allows skipping the design or discarding the draft. Malformed layout sets fall back to copy review and manual design. These limits are proposed pilot defaults.

## Store design review

An enrolled and verified owner can generate layouts during local store setup and in the catalogue editor. Use the same pilot limits as Growth for the number of providers. Include the trial in both funding maps to offer a trial design. One approved request returns three editable choices and uses one successful setup credit. The owner can keep the original, choose a result, edit it or undo an edit without calling a model again. Public theme samples remain local. In the absence of an eligible model, the starter designs stay available.

The request includes the reviewed business offer, language, optional layout preference, current display settings and up to eight eligible item names. Exclude private details from these free-text fields. The route does not add prices, photos, city, customer records, account identifiers or credentials to the prompt. Provider output is restricted to predefined header, artwork, item arrangement, spacing, typography, colour and enquiry settings with a short plain-text invitation. The artwork comes from the built-in illustration library. Each set must contain three distinct covers, item layouts and designs.

The loading animation draws a local preview with the shop details while the request is pending. Only the validated response supplies AI options. The animation does not measure provider progress. Manual selection, saving a private draft and sharing the store are independent steps. A failed or duplicate request leaves the previous design in place. Provider spend and setup credit accounting are separate.

For a local test, build the V2 client with the API set to `/api` and quick signup enabled. From the server directory, use a local test replica set and Chromium with Python Playwright. Run `NODE_ENV=test node scripts/dual-registration.mjs --v2 --store --store-design`. This uses simulated identity and AI transports. Test with a funded staging model only after separate approval.
