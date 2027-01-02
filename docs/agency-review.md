# Advanced pilot • client review and private access

31 December 2026 · P5 increment following the catalogue measurement correction · base 0a47a79

## Acceptance and scope

An agency can review the first 100 active businesses by ID, see a truncation warning, select a city, and filter declines, missing evidence or outstanding approvals. The largest absolute fall in leads comes first. Aggregates describe the filtered results. Hidden businesses lose their approval controls. An owner approves exactly one business and period. An approved HTML download contains the agency name, that business and its measures. The client can open a private review in English, Hindi or Hinglish with a verified Growbhaya account in their own workspace. This grants no agency membership.

An approved report has one current revision per business. Reapproval replaces the older version and removes its link. A manager may export an approved report. Only an owner can approve or withdraw. The signing owner can issue or rotate one link for a selected verified email. The owner copies it manually. An email typo requires rotation. No messages or paid calls are sent. Do not invite clients as workspace-wide viewers to share an individual report. Existing workspace roles and historical reports retain their prior scope.

## Counting and interpretation

- Complete UTC windows of 7 or 28 days exclude the current partial day. Compare with the immediately preceding window of the same length. Count CRM leads marked Website by creation time, including catalogue callbacks. Won is the current status of the new cohort. Competitor and open action counts reflect the current database. They are not historic time series.
- Eligible provider responses have a completed scan, a supported provider, a nonblank completed answer, a known mention classification and a generated or search-grounded evidence type. Show mentions, denominator, grounded count and latest sample date. Missing data stays unavailable. The counts describe actual samples. Changes in questions can change results. A Gemini answer cannot validate a Google AI Overview.
- Catalogue counts use a separate namespace within SiteVisit. One page load generates an in-memory random ID. Requests carry the listing version and QR link marker. Old QR codes have no marker. A QR link can be forwarded, so its use does not prove a physical scan. Refreshing creates another view. The site and catalogue counts exclude each other in hosted-site analytics. The merchant summary combines them and shows the split for periods with tracked store activity.
- The visit counter adds no tracking cookie or contact field. The existing 35-day visit expiry remains. The existing lead consent and idempotent lead write remain authoritative. An accepted enquiry can recover a missing view. Analytics failure cannot reject an otherwise valid lead. No historical visits are inferred from old contacts.

## Deployment and rollback

1. Preserve existing plan settings and deploy the compatible API before updating the UI. The optional fields are SiteVisit.marketChannel and ClientSignoff.proof and expires. Verify the sparse proof index where automatic indexing is disabled. No backfill or status rewrite is needed. Use a transaction-capable MongoDB deployment.
2. Include an approved Max or Enterprise agency workspace ID in both OUTCOME_DESK_WORKSPACES and AGENCY_REVIEW_WORKSPACES. The latter defaults to empty. Use an agency or large-business profile and the Advanced dashboard. Legacy report requests without a window retain their original shape and digest.
3. Set MARKET_VISITS_ENABLED=true only after checking measurement notices and the local catalogue pilot. It defaults to false. Existing site analytics continue independently. Check one signed-off QR callback, one duplicate retry and one direct site visit with synthetic data first.
4. To end sharing permanently, withdraw each outstanding approval before removing the IDs. Removing either allowlist blocks reads immediately. Re-enabling before expiry can restore an unwithdrawn grant. Setting MARKET_VISITS_ENABLED=false stops new catalogue counts. Preserve subscriptions, audit records, earlier drafts and lead data. Review the AWS and Render revision pair and actual CI results before enabling a cohort.

The report secret is in the URL fragment. The authenticated app submits it in a POST body. The server stores only a proof bound to the verified email, alongside expiry and revision. Never log bodies, URL fragments or credentials. Each read checks the current grant, expiry, issuer access and plan, signing owner, business, and the original window recomputed against current data. A mismatch denies access. Views and decisions use transactions and audit records. An open tab rechecks on visibility changes and every minute. Withdrawal blocks future reads and exports. Previously saved copies cannot be recalled.

## Verification and next gates

Local Node 24 checks covered 324 backend tests, 7 upgrade tests and 131 client tests. Lint and the production-mode paired frontend build passed. Vite continues to report a large entry chunk. Disposable MongoDB 7 replica set fixtures covered the catalogue, 3 properties, two reporting windows, missing and excluded observations, stable provider summaries, concurrent approvals, wrong recipient, replacement, account suspension, expiry, downgrade, disabled flags, changed data and withdrawal. Chromium covered the authenticated agency and separate recipient at 320, 390 and 1280 px. Data and provider responses were synthetic.

Use the existing CI commands plus NODE_ENV=test node scripts/local-market.mjs from server. The commercial and release fixtures run the additional agency checks. Consult GitHub checks for the exact pushed revision. No production toggle is part of this change.

Before expanding the pilot, have an agency complete two real reporting cycles for three properties. Measure preparation time, delivery errors, confirmed client access, and willingness to pay. Confirm there are no cross-client disclosures. Further work includes recurring draft preparation, explicit delivery preferences, richer agency branding, scoped integrations and matched-prompt competitor trends. No claim of commercial superiority follows from synthetic testing.

## Report studio increment

This opt-in extension adds a private edition for each client, with agency name, one of three palettes, optional workspace logo and an optional first reviewer. Owner approval stays separate from the team check. First reviewers must be active admins or agency managers with dashboard access in this workspace. Digest and revision guards protect against replacement during review. Only the approved client receives the single scoped report. No automated mail or external AI calls occur.

The team sees changes among up to 100 approved competitors in the latest comparable scans of the two periods. Show at most 10 changes. Require at least three paired observations on the same provider, model, question and evidence type. The recipient sees aggregate mentions and completed work by category. The portfolio approval count follows each property's working draft when present, while scores use live data for the selected window.

Add the same exact workspace IDs to AGENCY_STUDIO_WORKSPACES after enabling OUTCOME_DESK_WORKSPACES and AGENCY_REVIEW_WORKSPACES on a Mongo replica set. Create the AgencyRoutine indexes before activation. Every immediate or scheduled edition uses one existing weekly report credit. When enabled, preparation is due every 7 or 28 days at 00:05 UTC. The monitoring worker picks one due property per tick, checks scope, plan, membership, maintenance and quota, and atomically replaces the private working copy. A delay skips missed cycles. An exhausted quota retries next Monday. Publication and previous sign-off remain separate.

Rollback by pausing schedules and withdrawing grants before removing the studio allowlist. Removing the flag alone suspends processing and branded reads but preserves stored data and due times. Re-enabling can resume pending work. No backfill is needed.

Local checks in the commercial fixture cover concurrent preparation, team checks, quotas, stale revisions, schedule cancellation, audit and privacy. The paired browser fixture covers branding, scheduling, pause, export, address-bound client access and withdrawal at 320, 390 and 1280 px. Live tenant rollout still requires the CI and hosting checks above.
