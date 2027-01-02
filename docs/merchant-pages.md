# Local merchant website builder

This pilot extends the existing visual editor and the same site the buyer visits. The design benchmark is the published [Wix AI website builder](https://www.wix.com/ai-website-builder) and [Hostinger website builder](https://www.hostinger.com/website-builder). Both describe AI-assisted creation and manual design controls. This release targets a specific merchant task. Create a collection from existing business details, rehearse the cart, review the site and approve a version. It does not establish full product parity.

## Owner workflow

1. Choose a design in the existing studio. The provider budget, consent and plan determine whether suggestions from one, two or four configured providers are available. No additional model call is needed to apply the design.
2. Open the preview editor on a laptop or phone. Use Add a page to choose a collection, story or visit page, or apply the suggested set in one step. Service businesses start with a visit page and can enable appointment requests that the owner confirms. A store prioritizes the collection. Existing pages and billing choices stay untouched.
3. Tap a heading or text in the preview to edit it by voice or keyboard. Switch layouts, choose an approved photo or the built-in category artwork, reorder blocks by dragging or using the arrows, and try the expanded or phone viewport. Each custom page has its own stable path and search description. Review the menu order and search preview before saving.
4. When the shop is enabled, the owner can inspect product availability, payment connection, delivery, returns and cash settings. Try a cart with up to 20 recently created active products. The test basket stays inside the editor, uses the displayed price and shows a subtotal only. No phone number, buyer session, checkout request, order, stock change or payment is involved. Refreshing the editor resets this basket.
5. Save a private draft. Inspect the new and removed addresses before approving publication of the exact saved revision. The existing owner, verification and online checkout requirements still apply. A changed or stale payload cannot be approved.
6. On a published shop, the first collection section uses the existing live product component with variant, stock, cart and account handling. Owners can choose a starting product category from the recent preview products. The buyer can switch to all products or another category while keeping the same cart. This is a display filter. It never limits purchase permissions or changes inventory. Other catalogue sections are informational. Payments, tax, discounts, pickup, cash on delivery, slots and returns depend on the merchant's active settings. Delivery tracking shows an expiring approximate area only when shared with permission. Continuous rider GPS is outside this release.

## Rollout and limits

Use exact workspace IDs for the existing local setup and editor flags, then enable `STORE_PAGES_WORKSPACES` for selected local paid owners. The initial maximum extra pages are 1 on Starter, 4 on Growth, 8 on Max and 12 on Enterprise. Each supports up to eight typed blocks. Trial catalogues and existing included website pages are unchanged. These are pilot limits, subject to commercial review. No plan price, billing, subscription or stored record migration is required.

The optional `website.pages` array uses reserved `page-` paths and a closed content schema. Merchant scripts, arbitrary destinations, nested HTML and CSS are not accepted. Photos reference the merchant's own uploaded gallery. Visits to custom pages use a separate analytics bucket. Only a live version supplies public metadata. When the existing shop document pilot is enabled, `/api/presence/public/:slug/document/:section` and the shop sitemap include those addresses. Mapping these documents to production HTML requires the existing paired-build routing rollout on the hosting layer.

Deploy the additive reader before the editing controls. To pause writes, remove the new workspace flag. Keep the readers in place for saved and published versions. Owners can unpublish even while the flag is off. On a downgrade, over-limit drafts cannot overwrite a published version. Do not roll back to a reader that rejects the new field while pages exist. The previous history workflow can restore an eligible copy privately before owner review.

## Verification

The focused tests cover language and category choices, page limits, duplicate addresses, reserved paths, sorting, invalid content, SEO and sitemap output. The synthetic Chromium journey exercises a laptop and phones, section dragging, undo, cart isolation and the public buyer flow through a simulated payment, signed callback, refund and tracking page. The isolated test issuer supplies only expiring boolean verification outcomes. The real merchant approval and production registration requirements remain in place. Use the [pilot release criteria](two-week-pilot.md) for hosted verification and human testing.

### Local release record

The builder change passed 347 server, 7 upgrade and 145 client checks, client lint and a production-mode build. The browser rehearsal used a temporary MongoDB replica set and isolated payment responses. The separate mobile cash journey verified delivery estimates, consent, expiring rounded map positions, withdrawal, denial for a different buyer, returns, stock and refund. Provider traffic and external maps were simulated. The live customer data, keys and deployment stayed untouched.

Before enabling a workspace, require both CI events and the hosted launch checks for the final revision, a paired Amplify and isolated API build, and owner usability and commercial sign-off. Check the current evidence on [PR 47](https://github.com/Hemu12344/growbhaya/pull/47). Paid model quality, field delivery tracking and production payment activation remain unverified.

## Business-specific storefront pilot

### Merchant decisions

The owner picks the customer task and a look. An industry suggestion never opens ordering or enables delivery. A salon can take appointment requests and sell products together. A café can show a menu without checkout. A repair service can invite a quotation request. A course provider can collect enquiries. An existing online payment connection stays under its original controls. The mobile and laptop editors share the customer renderer, change history and private approval flow.

The merchant's name determines a repeatable variation of the category artwork frame locally. Editing products keeps the same starting look. The design comparison can use up to one, two or four budgeted providers when available and approved. The added inputs are the appointment goal and permitted design choices. This request excludes photos, contact details, names and free text. The server rejects unexpected keys and out-of-plan suggestions. The comparison chooses a complete proposal with the most matching style attributes across responses. Ties use provider order. Existing numeric sizing and spacing use the median. The owner can compare against the original look and override each setting. No additional model request is required.

| Pilot tier | Website controls | Customer tasks |
| --- | --- | --- |
| Starter | Split or Poster, two fonts, two frames, seven palettes, static image | Enquiries |
| Growth | Adds Gallery, italic headings, Circle, photo focus and Rise | Adds bookings, orders or both |
| Max and Enterprise | Adds Cut, Reveal and Float | Same task controls as Growth |

These limits are provisional. Trial catalogues, existing subscriptions and plan pricing stay unchanged. The tools support English, Hindi and Hinglish. Some existing buyer forms still use English.

### Security and rollout

1. Deploy both readers behind the existing local setup, editor and pages flags. Add the same exact workspace ID to `BUSINESS_STUDIO_WORKSPACES` only after paired release checks and owner acceptance. Design provider access separately requires its existing configuration, consent, credits and spend limits.
2. Only local owners can save the optional `website.visual` and `website.fulfillment` fields. No migration or backfill is needed. The server rechecks entitlement on save, quote, restore and publish. Image selection points into the merchant's approved photo list. Publication still requires an exact draft revision, owner approval and all applicable verification checks.
3. Newly configured orders default to arranging fulfilment with the merchant. Pickup only, delivery only and both are explicit choices. Existing stores without the field retain all previous methods. Both pricing and order creation reject disallowed methods with HTTP 409 before stock or payment work. An exact, previously accepted order retry can still fetch its receipt. Cash, shipping fees, availability and delivery slots have separate settings.
4. Remove the workspace ID to pause changes. Keep the reader and checkout enforcement in place for published stores. An owner can hide the site. To revert content, restore an eligible version as a private draft and review it before publishing. Rolling back checkout code to a version that ignores the new field could re-enable delivery.

### Acceptance and remaining work

- The client and server unit checks cover plan and workspace access, provider output rejection, locally stable styling, customer tasks and order restrictions.
- The browser fixture covers six trades at 320, 390 and 1360 px, reduced motion, deep links, product display and preselection of a requested treatment. The paired API fixture exercises mixed tasks, private edits, owner review and sandbox checkout. Run the existing launch readiness workflow on the final revision.
- Before enabling any workspace, require a matching Amplify preview and isolated API revision, budgeted real-provider evaluation with consent, human review of each language and tier, and a focused security review. Current evidence and remaining release blockers are tracked on [PR 47](https://github.com/Hemu12344/growbhaya/pull/47). Vendor comparisons require a timed merchant study with the same briefs and tasks.

Local validation for this batch passed all eight additional unit cases and the six business journeys across three viewport sizes. The isolated design and checkout rehearsal passed direct cross-workspace write denial, rejection of unsupported visual tokens, missing and disallowed fulfilment methods, valid pickup, sandbox payment events, duplicate callback handling, refund and unpublish. No live providers or customer records were used.

## Per-business data and recovery

Use a single reviewed website engine for managed sites. The merchant chooses the public content for their business. A release changes the engine for the enrolled cohort. A merchant approval changes one website. Separate customer code repositories would multiply deployment credentials, branch quotas, patch work and opportunities to mix customer data. A dedicated private repository for a future custom-code contract would contain permitted code only. Never commit a website export, customer photos, credentials, order history or identity evidence to Git.

### What ships behind the storage flag

- Use a MongoDB replica set and deploy compatible readers before setting `SITE_STORAGE_WORKSPACES`. This also requires the two existing exact workspace lists `SIMPLE_SETUP_WORKSPACES` and `SHOP_HISTORY_WORKSPACES`, local owner access and an active plan or trial. The new collection is `ShopVersionAsset`. Verify the unique workspace, business, page and digest index and the expiry index before enabling writes. Existing draft, live, public and undo formats remain readable. No data rewrite is needed.
- An explicit changed draft save archives the previous saved draft in the same transaction as the revision check, page update and audit. An identical save consumes no slot. Restores produce a private draft with the existing undo window. Publishing still requires owner approval for that exact revision and the original verification checks. Hiding the site remains available.
- The draft history keeps up to 3 copies on trial, 5 on Starter, 10 on Growth, 20 on Max and 30 on Enterprise, for at most 30 days each. A full history rotates the oldest copy. On downgrade, if there are already more copies than the new limit, new archives pause until enough expire. The live page and current private draft remain intact. Three outgoing public copies and the one-day undo copy have separate limits. TTL cleanup may lag. Expired versions are excluded at read time.
- Draft history reuses identical site images within one workspace, business and page. Each stored image is checked on recovery. A missing or damaged image blocks that recovery, even when identical bytes exist in a different business. The storage meter estimates visible site payload only, excluding operational records, metadata, database overhead, replicas and infrastructure backups. It is unsuitable for charging customers.
- In **Older versions** an owner can download a confirmed JSON export of the current saved draft. The audit stores the actor, workspace, business and revision. The file contains the website profile, including any visible contact details, testimonials, logo and gallery. It excludes inventory records, payment credentials, account records, orders and code. Treat it as private. The supported in-product restore uses retained server copies. Downloaded JSON is a portability export with no upload endpoint.
- To pause, remove the storage flag and leave the readers and TTL indexes in place. This hides draft history and export while preserving current content and the public history workflow. Re-enable for an eligible owner within retention. Keep compatible industry readers installed if any new trade has been published.

### Business types and boundaries

The builder also suggests stays, real estate, wholesale and manufacturing, events, creative portfolios, software, community, travel, vehicle services and professional services. These are optional starting points with localized calls to action, art and catalogue sections. A hotel can receive a date enquiry, a wholesaler a bulk price request and an agency a project brief. None of those confirms stock, a room reservation, ticket, donation or legal engagement. The generic business option and manual design choices remain available. Sector integrations require dedicated evaluations before activation.

### Capacity planning and validation

Budget from real stored bytes, requests, transfer, replicated database usage, retention, provider spend and support effort per site. Model the maximum draft media bound using six JPEG data URLs of at most 215,000 characters per version. At 30 slots and all distinct images that is about 38.7 MB of encoded media before overhead. Storage on the existing replica set is for the bounded pilot. Before increasing media limits, evaluate private object storage with tenant-scoped keys, encryption, short-lived signed reads, lifecycle policies and regional restore drills. Database snapshots from the same cluster cannot prove disaster recovery. Verify independent backups and removal policies before commercial rollout. This change provisions no infrastructure and adds no fee.

The isolated API fixture passed two workspaces and three sites with a common owner, including a second business in the same workspace. It covers unauthorized copy access, wrong-business restore, invalid export, unchanged drafts, concurrent writes, image reuse, eviction, missing media, tier changes and rollback. The mobile test passed download cancellation, JSON scope, private restore and undo. Browser examples passed for ten trades at three widths. The additional ten trade definitions also passed task and catalogue label checks in all three languages. Run the final revision through [the launch criteria](two-week-pilot.md) and independent security review before enabling workspaces.

## First website for a local owner

### Rollout and rollback

Ship the compatible readers and optional fields before enabling `LOCAL_FIRST_WEBSITE=true` on a staging server. This is a signup switch for guided local owners with no business. Keep guided registration, the local studio and the client assisted signup enabled. Existing email, Google and mobile verification rules still apply. The separate mobile-only pilot retains its own sign-in sequence. Professional registration, existing profiles and subscriptions remain unchanged.

Keep the switch off in production until the paired release has passed staging and a real merchant can complete the journey. Turning it off returns new visits to the previous guided flow and closes the recommendation endpoint. Keep readers for the optional `firstIndustry`, `firstMark` and `studioMark` values. There is no backfill, change of plan, new charge or automated publication.

### Owner journey and limits

1. Ask for the work in the customer's words. Hindi, Hinglish and English each include an example. The merchant can hear the prompt where browser speech synthesis is available, speak with microphone consent, type, or defer the question. A confident final answer advances. Uncertain speech is editable. Speech support, accent recognition and language quality depend on the device.
2. Keep the answer in the registration component until an account exists. The tab then holds a short-lived handoff under the owner and workspace IDs. It contains the work and language, plus the selected design when chosen. It expires after 30 minutes from the last save. Login data, audio, business name and location fields, AI consent and publication approval are excluded. Invalid or foreign handoffs are discarded. A missing answer prompts the owner again.
3. Immediately show three local designs after verification. Keep the owner's original words as the category. The rendering engine has twenty visual families and a choice of four illustrations for less common activities. It supports open-ended work descriptions. It cannot promise an industry-specific integration for every trade.
4. For optional AI matching, enroll the exact workspace in `SIMPLE_SETUP_WORKSPACES` and `AI_SPEND_WORKSPACES`. Configure the plan and provider limits and model rates in `AI_SPEND_POLICY`, plus `SIMPLE_BRIEF_PROVIDER`, `SIMPLE_BRIEF_MODEL` and the corresponding server credential. The new workspace may not be enrolled yet. Local results work independently. One explicit consent sends the work answer to one configured provider. A successful match uses one setup credit. Identity fields and authentication data are excluded. Do not type sensitive information into the work answer. The provider can only suggest a family, an optional approved illustration and a permutation of the three styles. Invalid suggestions, budget holds and service errors leave the local options usable.
5. Choosing a look opens the private builder. Ask for the business name and city or village one at a time. Allow correction, then require an owner decision before inserting the private business, preferences, audit entry and idempotency receipt in one transaction. The website editor uses the selected design and separates the initial save from any later publication. Existing verification, plan, public launch, payment and hosting checks remain mandatory where applicable.

### Local proof and remaining gates

The browser fixture in `server/scripts/dual-registration.mjs` uses an isolated replica set, simulated voice, inbox and SMS, synthetic Google sign-in and a provider double. It checks Hindi multi-service input, layout choice, refresh, correction, a private draft and independent web and team sign-in. The provider test exercises the real setup credit and spend ledgers with synthetic usage. The client and server tests cover workspace binding, expiry, invalid data and four mocked model transports.

Before rollout, verify the exact paired build on isolated staging, real low-end Android devices, real Hindi and Hinglish speech with opt-in volunteers, and an authorized provider with capped spend. Confirm the external verification and hosting gates independently. No live OTP, AI quality, payment, registrar or document verification claim follows from the fixtures.

### From a private layout to a trial store

With local guided signup, the first website flag and Market enabled, an owner can say a layout number in the displayed order or tap it. The order survives a reload in that owner's short-lived tab preview. An uncertain or ambiguous choice asks for another try. No voice choice authorizes a publish, charge or verification. The store action appears on a saved private page with no pending changes.

The review reads the current business and workspace at the requested site revision. It copies item names and exact rupee prices only, uses the business city, reports skipped entries and asks about missing or ambiguous prices. Trial permits five items. It never replaces a saved store. Store save, sharing and hosted site approval remain separate. Disable LOCAL_FIRST_WEBSITE to turn off this entry point without removing any saved stores or sites.

Local checks passed for three signup routes, simulated Hindi voice selection, refresh, a two-service draft, invalid and stale source revisions, private store save, no link and repeat access. The 17 focused browser-independent checks include Indian price grouping, Hindi digits, privacy filters and plan limits. Real speech, delivery and paired staging still need validation.

### First cover preview • PR 47

Use `LOCAL_COVER_PREVIEW=true` only alongside the guided local first website pilot. The server advertises this opt-in to eligible owners. Only a new first website uses it. Photo editing and comparisons use no provider or AI credits. A browser without a supported decoder can still use the artwork and complete setup.

The merchant selects a still business image, moves the square frame by tap or arrow key and adjusts zoom. The browser checks the format and size before decoding (JPG, PNG or WebP, up to 6 MiB, 6,000 px per side and 13.5 MP). Only a fresh JPEG of the selected area, at most 215,000 data URL characters, may be included in the approved site draft. The original file, filename and EXIF are not sent. No ID document belongs in this feature. Refresh clears the pending photo. Replacing, removing or cancelling it never changes the saved draft.

A short in-memory transfer between routes checks account, workspace, login session and destination. The builder destination also includes the newly confirmed business ID. The transfer expires after 90 seconds or on cleanup. Browser storage and history contain no photo. The initial business approval excludes images and each website approval remains independent. Existing publication, photo limits, recovery and plan enforcement still apply. Deploy the optional `studioFrame` reader first. To roll back, disable the flag and retain compatible readers for saved and published pages.

Local results on Node 24 include 19 focused checks, production build, lint on changed components and all three registration paths. The browser test covers a corrupt image, keyboard crop, cancellation, AI reordering without image disclosure, removal, refresh, rejection and one approved private write on an isolated replica set. No hosted release or real customer outcome was measured.

### Practise an enquiry before publishing • PR 47

Enable `LOCAL_QUICK_ENQUIRY=true` for the local studio pilot. New eligible trial pages get suggested questions matched to the business and selected item in Hindi, Hinglish or English. An owner can try this with a private sample during setup or in the builder. That sample never posts a request or creates a lead. New saves use an optional `studioEnquiry` marker. The server checks local owner access and rejects adding it to an existing draft. Disable the flag to stop enrolment. Existing marked pages retain the enquiry route and markers when edited. No backfill or changes to billing.

On the published test page the visitor can still type their own question. Switching suggestions requires confirmation before replacing typed text. Contact permission and the existing phone and field checks precede submission. A selected item travels with the question to the existing lead inbox. No price, stock, booking or order is promised. The test uses a synthetic shop and visitor with a disposable database. Check that practice generates no entry and the single approved enquiry belongs to the expected workspace and business. A lead is not a sale.

22 focused client checks passed for the initial site, cover, enquiry, catalogue and market. Three registration paths passed, including a Hindi rehearsal before a private save. Production still needs the paired staging checks and a separate release decision.

### Owner review for paid website text • PR 47

Opt in exact local workspace IDs with `SHOP_COPY_REVIEW_WORKSPACES`, `SIMPLE_SETUP_WORKSPACES` and `AI_SPEND_WORKSPACES`. Requires an active paid plan, the local owner's dashboard membership and an approved model with provider, plan, cost and token limits. If the studio is active its provider allowlist also applies. The current writer uses the first configured Gemini or OpenAI model. Remove the review enrolment and refresh the session to restore the original editor. No migration is needed. Existing unselected accounts retain the original behaviour.

- The owner can optionally dictate or type a short style request. Voice has separate browser consent. Review shows the specific name, category, city, local offer, language and layout to share and the single-credit cost before each request. The server compares these facts to the active tenant's business. A missing approval, stale record or changed provider blocks the reviewed request before spending. A private description, catalogue from another source, photos and contact fields are excluded. Automated filters are a guardrail. Merchants still need to check what they share and verify factual claims.
- The existing website draft service checks daily capacity, local monthly credits and provider spend. A valid draft spends one credit even if no changes are selected. Only one named provider receives this request. The existing advice reservation and usage records track the result without storing the prompt. No save or publish endpoint is called by the model.
- Changes start unchecked. The owner can choose headings, introduction and contact copy separately. Advanced plans can also review the story, matching service descriptions and individual FAQs. Other entries and commerce data are preserved. The assistant can undo and reconsider the same proposal in memory before saving. The manual editor has its existing undo history. Saving privately and publishing remain separate decisions.
- Test with the disposable replica set and intercepted transport in `server/scripts/dual-registration.mjs`, plus the mobile browser fixture and both copyReview unit suites. Run a separate real-device pilot with approved model budgets before rollout. This step covers text on supported page sections. It does not generate arbitrary new pages or deploy a site.

Focused results on Node 24 include 3 client checks and 2 server checks. The 390 px Chrome fixture used simulated speech and one synthetic writer response. Choosing one heading, undoing, applying it again, cancelling a save and confirming a private draft passed. The registration suite used a disposable local replica set and intercepted Gemini SDK request. Missing consent, mismatched provider, stale city, unrelated workspace and duplicate requests were rejected. A valid response settled one website spend record and consumed one local credit in addition to the earlier design credit. No live provider quality, production leads or competitive advantage has been measured.

#### Manual preview contrast

Reopening a studio draft in the manual editor exposed a button reset that removed the background from the main contact action. This was reproduced with a synthetic paid salon at 390 px. The preview reset now excludes cover actions. The browser regression test checks that the contact action has an opaque background and at least 4.5 to 1 text contrast after reopening the saved page. It failed before the CSS correction and passed on the rebuilt preview.

## Editorial storefront and first return

A local owner with a reviewed registration in the current tab resumes the existing review and explicitly confirms it. A short work-only registration still opens the design chooser. With no catalogue yet, an existing site or its stock comes before the optional catalogue prompt. Returns, orders and leads keep priority. Trial keeps its catalogue and enquiry path.

Max (agency) and Enterprise owners can choose the editorial layout in an eligible local shop with manual or online checkout. Enrol only the matching workspace ID in STORE_COLLECTION_WORKSPACES alongside the simple setup, editor and store pages flags. Empty by default. Changing a subscription never publishes a design. Other business categories can continue to use the existing enquiry or booking pages.

The private rehearsal uses up to 20 active items with photos on the first six positions. Public collection pages use the existing inventory, favourites and shared bag. Customer checkout, payment, verification and owner publication gates remain in place. There is no data migration. To roll back, review and publish Standard before removing enrolment. Removing enrolment alone prevents new editorial writes and leaves the last public version readable.

Local checks covered scoped registration, owner review, other-workspace denial, trial and paid restrictions, filtered inventory, saved items, cart continuity, simulated payment callbacks, refunds, private edits and unpublishing. The paired browser test waits for API capacity between journeys with the normal server limit. The MĀHI sample uses the catalogue and collection components with fictional inventory. Its local order state and editor controls are for rehearsal only. The private sample cannot verify an AWS deployment, production SMS, real payment settlement or a merchant domain.

## First mobile destination

With LOCAL_FIRST_WEBSITE and local catalogue access enabled, LOCAL_START_CHOICE_WORKSPACES opts a local owner into a mobile choice after describing the work. The optional Business.startWith field stores the first destination on the existing workspace transaction and receipt. Old registrations without a destination remain valid. No subscription, domain, sharing or hosting permission is inferred.

- Store opens the private catalogue for item and price review. Sharing the Growbhaya link or QR requires a separate action. The existing list can later seed a website draft without overwriting an existing site.
- Website keeps the design chooser and separate owner review. No domain is purchased. A voice answer can move to the next question. Unclear results, mixed destinations and approvals require a deliberate choice.
- Disable the workspace list to stop offering the choice. Keep readers for saved preferences. The choice never enables paid commerce. Store growth recommendations, connected Google Business Profile observations and verified custom domain launches are separate work.

The API fixture checks disabled enrollment, explicit approval, private store creation, replay without duplicates, and catalogue isolation. Browser coverage includes Hindi speech, ambiguous choices, return after reload and switching back to a website before saving. Speech and identity providers in this fixture are simulated.

## Local store • selected items for a customer

The store pilot adds an optional step between an approved public catalogue and a buyer enquiry. Set `LOCAL_SELECTION_WORKSPACES` to specific enrolled workspace IDs on the API after review. Default off. This also covers active trial stores. No data migration, checkout, account creation, message delivery or provider call is involved.

1. Only a store owner managing a visible list can use the picker. Choose up to eight different items, with 1–99 units per item. Review the line totals, then explicitly copy the public link and decide where to send it. Unknown prices suppress the total. The link allows browsing the full public store.
2. The fragment contains the existing public slug and approved version plus indexes and quantities. Anyone can edit it. It has no authentication or pricing authority. The buyer sees current public names and prices, can dismiss the suggestion or change quantities, and must separately request contact. The API revalidates consent, quantities and the published version. No stock is reserved.
3. A different store, republished list or malformed selection drops the entire suggestion. Disabling the flag restores ordinary catalogue links. Hiding a store rotates its slug. Previously copied public text cannot be recalled. A local copy is not an audited share or evidence of delivery. Existing owner publish and withdrawal audits remain in force.

Validation covers malformed inputs, cross-store and outdated versions, quantity limits, missing prices, translations, the workspace allowlist, and the existing API checks for duplicate enquiries and publication races. The pilot success criterion is at least four of five shop owners independently preparing a two-item link within 60 seconds. Every buyer must distinguish an enquiry from a paid order. Field testing remains open.

## Design from a description of the work

A local owner can describe their business in Hindi, Hinglish or English, including work outside the trade list. Choosing Store leads straight to an enquiry catalogue. Choosing Website leads straight to the site builder. An eligible owner sees three previews in either path. The initial suggestions are local, deterministic and free. The optional provider action discloses the provider, input and one-credit cost before it runs. The owner can dictate a revision, choose a numbered option by voice, or change the design manually. Returning to compare the last provider response in the same screen session costs no extra credit.

The new planner proposes a layout, palette, item grid, customer intent, preferred website section, picture frame and optional short enquiry button. Examples include estimates, dates, appointments, portfolio enquiries and wholesale rates. Only available, visible sections can move. Existing cart, booking and authored site actions retain priority. Paid visual settings are constrained to the available plan. A provider cannot change contact information, invent inventory, edit prices, set up delivery, enable bookings, install scripts or publish. The existing website editor and catalogue manager handle the other content.

### Pilot and rollback

1. Use an active guided local owner's test workspace. Enable the existing local first website, channel choice, studio and simple setup switches. Include the exact workspace ID in both `SIMPLE_SETUP_WORKSPACES` and `LOCAL_ACTION_DESIGN_WORKSPACES`. Use `LOCAL_QUICK_ENQUIRY` for the trial buyer-question rehearsal. The new flag defaults off. No backfill is required.
2. AI additionally requires an approved brief provider, model, credentials and priced spend policy with workspace enrollment. One provider handles each request. Offline suggestions stay usable without this configuration. Keep live providers disabled in automated tests.
3. On the new owner-only route `POST /experience/simple/action-design`, accept an activity before the first business exists. Afterwards require the active business ID in the authenticated workspace and fetch its saved description. Send the description, channel, language, optional presentation settings and edit request to the provider. Do not attach photos, registration details, IDs or the full profile. Treat all free text as potentially sensitive. The input validator rejects common identifiers and credential patterns. Owners should review the text before consenting.
4. Verify a selection is private until the existing human approval flow. `Business.firstPresentation` seeds the first draft. The versioned website and market records own subsequent edits. Copying a design to an empty destination keeps the source separate. Existing launch checks and plan limits continue to apply.
5. To halt new designs remove the workspace from `LOCAL_ACTION_DESIGN_WORKSPACES`. Keep readers deployed so saved versions render. Previous clients can save other fields without erasing the presentation. A fresh AI request is unavailable after removal. No subscription, domain, identity or payment migration is involved.

### Verification record

The focused run passed 11 new unit tests and the isolated registration API and Chromium journeys. Tests cover unknown trades, Hindi voice selection, denied consent, three layouts, editing a private draft, wrong workspace scope, duplicate suppression, two metered fixture calls, no automatic publication, flag rollback and compatibility with clients omitting the new field. All four provider transports use simulated responses. The registration suite runs the new browser path alongside the original path. Reproduce it with the normal production client test build, a disposable local replica set and `NODE_ENV=test node scripts/dual-registration.mjs --action-design` from `server`.

Remaining pilot work includes provider quality checks with approved credentials, a staged owner trial with unfamiliar businesses and verification of a paired deployment. Artwork still uses owner photos or a finite illustration library. The model composes supported blocks and button wording. Bespoke business logic and integrations require separate engineering and approval.

## Desktop and mobile follow-up

The public local design tool keeps the downloadable cover and adds an editable three-design comparison for Store and Website. It uses local heuristics in a temporary dialog. A visitor's input stays out of signup URLs and browser storage. Set `VITE_PUBLIC_DESIGN_STUDIO=false` to hide this comparison on the next frontend build. The existing `VITE_LANDING_TOOLS` switch still controls the whole tool. The Products menu groups existing destinations by task. There is no new public generation endpoint.

Owners also enrolled in `MERCHANT_HOME_WORKSPACES` see a design sample and shortcuts for the selected business. An existing website takes precedence when both destinations exist. An order-enabled site surfaces orders and inventory. A service site with an eligible booking configuration can open its appointment manager. Other owners can review customer enquiries and their list. An urgent task keeps priority. The design shortcut opens the private editor directly, and switching to the catalogue clears that shortcut. Licensed editors can compare phone, tablet and full available width, with a measured width in CSS pixels. This does not add arbitrary breakpoints, a code editor or a new entitlement.

The dashboard test passed on the local fixture with mobile and desktop layouts. A regression during testing caused the website editor shortcut to carry over to the store. The test now follows that transition, verifies the transferred design and saves a separate unpublished store. The additional unit check covers store, checkout, bookings, ordinary enquiries and restricted links. Pricing references supplied for design comparison have no effect on billing.

The first full dashboard test run exposed a regression in the shared business projection. Thirteen older presence tests failed. The design read now runs only for opted-in owner summaries. All 47 campaign and presence tests passed on the scoped fix without changing their expectations.
