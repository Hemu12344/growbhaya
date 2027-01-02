# Merchant design studio pilot

31 December 2026 · Local owners · Requires a paired frontend and backend

## What the merchant can do

A merchant can preview their catalogue and try a buyer's order or enquiry before saving a site. This rehearsal runs entirely in the browser. It never sends a lead, creates an order, starts a payment or changes inventory. The full site preview and existing manual design, cover photo and voice controls remain available. Ceramics and crafts have a gallery-first design and an original decorative illustration. A merchant photo takes precedence.

For AI assistance, the owner reviews the list of providers and maximum credit use. The comparison sends only the category code, enquiry or store goal, preferred style and approved layout descriptors. It excludes shop identity, contact details, inventory, prices, photographs, free text and customer information. Separate copywriting still uses a separate acknowledgement and credit. The website editor keeps the original palette and layout selected by the owner. A second tap switches between original and refined versions. A private draft needs confirmation. Publication remains a separate existing review with the existing verification, plan and checkout gates.

## Design allowance

These labels describe website design assistance. Billing prices and entitlements are unchanged.

| Current subscription | Design label | Providers per comparison at most | Existing monthly setup credits | Full comparisons if no other credits used |
| --- | --- | ---: | ---: | ---: |
| Trial | Basic | 1 | 3 | 3 |
| Starter | Basic | 1 | 10 | 10 |
| Growth | Premium | 2 | 30 | 15 |
| Max | Luxury | 4 | 60 | 15 |
| Enterprise | Luxury | 4 | 120 | 30 |

Trial retains its single page and catalogue. Starter retains multiple pages. Growth adds store, gallery and booking tools. Max adds Signature. Enterprise also supports Showcase. Optional upgrade links open the subscription page without buying anything. One successfully validated ranking consumes one setup credit, including when providers agree. The existing limit of eight suggestion attempts per hour and other setup work can reduce capacity. A maximum of 800 output tokens is requested per provider. No new subscription tier or real purchase is created.

## How a comparison works

1. The backend checks local owner membership, active subscription, active business, workspace flags, priced model configuration, requested provider order and explicit consent. It offers configured providers in order of Gemini, OpenAI, Claude and Perplexity up to the plan cap. Missing providers are visible. A stale or changed list requires refresh. There is no silent retry on a different provider.
2. Each transport has its own workspace credit reservation, short duplicate window and shared platform money and token reservation. Incomplete or invalid responses release customer credits. An unpriced outcome after dispatch may still cost the platform money. The AI spend ledger retains unresolved holds for reconciliation. The remaining valid providers are identified. Manual design stays available on total failure.
3. A model ranks up to four approved variants and suggests three integers from 1 to 5. Reject markup, scripts, unknown keys, invalid values, repeated picks and out-of-range indices. Rank templates by median position across valid replies, then sum, then stable catalogue index. Unranked candidates score one place below the last pick. Show every provider's favourite and the overall best match. If they agree, show alternatives, with labels only on genuine first choices.
4. The owner chooses any supported design by tap or voice. Refined uses the rounded median for heading size, spacing and button curvature. This is deterministic composition of trusted React components. Models never execute code, change prices or modify checkout. Only the three bounded values are added to the saved profile. No provider response or secret is stored in the profile.

## Activation and rollback

- Deploy the backwards-compatible backend first. The editor accepts optional studioRhythm and the craft category. Keep those readers during rollback to preserve saved sites. No data rewrite is required.
- Configure exact local workspace IDs in SIMPLE_SETUP_WORKSPACES, AI_SPEND_WORKSPACES and DESIGN_STUDIO_WORKSPACES. Keep LOCAL_STUDIO_ENABLED enabled. Wildcard enrollment works only in tests. Never enable globally by default.
- In the deployment secret store, configure the assigned provider's API key and model name using the GEMINI, OPENAI, ANTHROPIC and PERPLEXITY prefixes. The existing AI_SPEND_POLICY must include rates for each provider/model and both token and money caps for the plan and provider. Provider pause gates still apply at dispatch.
- Validate contracted rate cards and model availability on approved staging before activating real calls. The cost ceiling for one comparison is the sum of each model's fixed fee and its rounded input and output reservations. Include hosting, support, failed calls, taxes and gateway fees in margin decisions. Current limits are pilot caps. They do not establish profitability.
- Remove DESIGN_STUDIO_WORKSPACES to stop new comparisons. Existing profiles and manual controls remain. Keep spend limits active for other AI features. The legacy single-provider style path resumes only where previously configured.

## Evidence and open gates

Automated unit tests exercise rank aggregation, ties, malicious extra fields, ranges, voice mapping and separation from commerce data. The paired release fixture uses isolated MongoDB, Express, a production-mode React build and Chromium. Synthetic provider replies exercise all four transport shapes, including a failed call, duplicate suppression, quota accounting, owner confirmation, a plan downgrade and a saved private draft. The mobile checks cover English, Hindi and Hinglish. No paid model quality claim follows from these tests.

Before broad rollout, compare the time to a first approved site and completion of a buyer task on mobile across grocery, food, craft and service shops. Require at least one merchant from each category to identify the offer, pick a design and reach the right action unassisted. Track wrong-category corrections, comparison cost, first enquiry and orders separately. Use real consented sessions to compare with other builders. No superiority claim has been verified. Production provider credentials, real checkout, verification providers and DNS changes are outside this pilot.

Local verification checkpoint on 31 December 2026 passed 327 server tests, 7 upgrade tests and 135 client tests, lint, a production-mode build and the paired browser fixture. Trial and Growth previews dismiss consent and exercise a private enquiry. Max approves the provider list, switches refinements, rehearses an order and saves a private draft. The earlier AWS preview was still pending at the checkpoint. Check the latest PR commit before release. Vite still warns about the existing shared bundle exceeding 500 kB.

### Private visual editor

Add a selected workspace ID to `STORE_EDITOR_WORKSPACES` for a local owner already eligible for the website studio. Leave empty to opt out. Existing trial catalogue, manual editor, tier and publication policies stay in effect. The editor requires a website-enabled draft or candidate.

The same site component runs in a restricted preview frame. The owner edits one piece of copy at a time, by voice with consent or by typing, changes the order or visibility of populated homepage blocks, compares the original, and confirms a private draft save. Store products stay first. Hidden homepage blocks can still have their own pages. Undo and redo are in memory, limited to 30 steps. Revision conflicts go through the existing save API. No extra AI requests, changes to the domain or new persistence fields.

The design pilot exercises a synthetic speech recognizer, 320/390/1280 px layouts, original versus revised, approved private save, credit totals, unchanged public state and disabled workspaces. Real-device speech recognition and merchant usability still require the field pilot. Removing the flag hides the shortcut and keeps saved drafts readable by the pre-existing editor.
