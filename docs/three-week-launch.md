# Growbhaya delivery plan through 21 January 2027
The [two-week pilot decision](two-week-pilot.md) supersedes the dates below. Retain this document as the historical engineering record.

Kickoff 31 December 2026 IST · [Draft PR 33](https://github.com/Hemu12344/growbhaya/pull/33) · [Acceptance criteria and engineering estimates](commercial-pilot.md#remaining-release-sequence) · [Phase 2 verification](phase-2-verification.md)

**The three-week target is a verified pilot decision on 21 January.** The full brief still includes production onboarding, managed commerce, Growth, Advanced, reliable provider billing and live merchant outcomes. The original seven estimates total 45–83 engineer-days before external approvals. A date alone cannot establish a production sign-off. Record independent evidence for each gate. Never count an offline rehearsal as a merchant launch.

## Sequence and dates

Work proceeds in dependency order. When a hosted gate is blocked, keep changes behind flags, test locally and record the missing evidence. Do not expose later functionality to customers or activate paid providers while its dependencies are open.

| Target in IST | Work and dependency | Evidence for acceptance | If blocked |
|---|---|---|---|
| 1–3 Jan | P0, Phase 2 release. Resolve the AWS preview capacity incident. Pair one reviewed revision with an isolated Render service. | Account inventory reconciles connected branches, preview jobs and domain mappings. Five Actions jobs and one Amplify preview succeed on the same SHA. Staging health, revision and positive and negative CORS checks pass. Verify both production hostnames separately. | Retain draft and same preview. Keep production, DNS, database and callbacks untouched. |
| 4–7 Jan | Finish P0 auth, billing and restore. Then P1 onboarding and P2 shop recovery. | Sandbox webhook replay grants once. Retry and refund reconcile. Rehearse mail, MFA, recovery, restore and rollback. Three first-time owners, one per intent, finish unaided and resume correctly. A restored page stays private until an owner rechecks it. | Correct the first failure. Log time, screen, language and non-identifying error only. |
| 8–10 Jan | P2, after P1. Fix failures from grocery, salon and service-device walkthroughs. | Each merchant uses speech, photo or typing, corrects one fact, chooses an appropriate design, reviews price, confirms the draft, then reaches a test order or enquiry within ten minutes. Verify human assistance and manual fallback. | Keep the shop cohort closed. Preserve drafts, credits and subscription rights. |
| 11–14 Jan | P4 reliability before any provider expansion. Then P2B sandbox provisioning. | Twenty authenticated users exercise reservations before enqueue, cancellation, restart and invoice reconciliation. No credit or budget overrun. Twenty sandbox jobs prove owner authorization, signed replay, rollback, failed provisioning and recovery with mock registrar and verification. | Pause the affected provider. Preserve holds for reconciliation. No live payment, domain registration or raw Aadhaar. |
| 15–18 Jan | Growth and Advanced acceptance, only after required foundations. | Two site owners each record a comparable baseline in five minutes, approve a fix, verify the same URL and follow a consented lead. One agency verifies three properties across two periods with client-specific access, withdrawal and paid demand. | Show what was measured. Leave unverified rankings, attribution and commercial demand open. |
| 19–21 Jan | Freeze a candidate. Repeat exact-revision CI, mobile, data restore, old-client, support and rollback checks. | Report each gate, observed margin, operating cost, failed scenarios and residual risks. Three real managed launches would also require separate explicit production authorization, ownership, DNS, TLS, reconciliation and handover evidence. | Ship only an approved scope. A missing critical gate means hold. Maintain a dated list of evidence still needed. |

## Development record

The 31 December snapshot of main was 05076e7. PR 30 remained at 8817224. Draft 33 at a021c45 returned five successful GitHub Actions checks but two Amplify records, one still running. Both public domains served HTML. The live login preflight lacked the required origin header on the bare domain. The connected Render workspace showed one production web service. Neither a staging API nor an AWS account branch inventory was available.

| Change | Completed in the review branch | Verification |
|---|---|---|
| Release probe | Enumerate all GitHub checks including repeated runs and later pages. Check the PR before and after, the preview host, exact revision and selected API. | The earlier head was rejected for duplicate previews and missing staging pairing. Tests cover mixed revisions, a changed head, production API, wrong pairing, missing staging marker and broad CORS. |
| Staging isolation | A separate opt-in service checks its database name, authentication configuration, sandbox mode and preview origin before opening a connection. | A production-mode client build pointing at a synthetic staging hostname passed with the real API on loopback, a disposable database and simulated GitHub responses. No hosted service was created. |
| Private page recovery | Local owners can inspect a previous page, confirm a private restore and undo that restore. Publication remains a separate decision on the exact saved draft. | Two independent shops with existing copies, admin denial, unapproved payloads, stale writes, concurrent restore, expiry, plan downgrade, revocation of the pilot and separate republication checked. A 360 px Chromium run previewed, cancelled, restored and undid a draft while the public URL stayed unavailable. |

### Operating the pilot

1. Keep production and preview credentials separate. Use a dedicated replica set or Atlas project with a principal allowed only on its empty pilot database. Choose a database name matching `growbhaya_pilot_<suffix>` with 1–40 lowercase letters, digits or underscores in the suffix. Use the Atlas SRV URI, or the loopback replica set for isolated local tests. The startup check validates the URI shape. It cannot establish account ownership, database permissions or absence of production data.
2. Only on the isolated Render service set `NODE_ENV=staging`, `GROWBHAYA_PILOT_STAGING=true`, `RANKAI_BILLING_MODE=test` and the exact approved Growbhaya Amplify PR origin as the only `CLIENT_URL`. Use a fresh high-entropy JWT secret of at least 32 characters and a distinct random 32-byte MFA key encoded as 64 hexadecimal characters. Render supplies `RENDER_GIT_COMMIT`. Never reuse production secrets or environment groups. Configure test-only mail capture. Omit paid model keys, production delivery credentials and live checkout. Use sandbox subscriptions only after separate test configuration. Verify the deployment owner and branch before trusting this origin.
3. Build the approved preview with `VITE_PREVIEW_API_URL` set to the isolated Render HTTPS origin followed by `/api`. Confirm that the backend and preview have the same full commit and that no production credentials, cookie or account is being used. The staging marker is a configuration check. Verify resource separation in the provider consoles as well.
4. Run the read-only command below from the repository root. Supply the full head and the verified staging origin without a trailing slash. Exit 0 means the automated probe passed. Exit 1 means a gate is open. Exit 2 means the evidence could not be collected. Review GitHub protections, AWS account quota, recovery, mail, callbacks, physical devices and operator approval separately.

```sh
node server/scripts/pilot-status.mjs 33 "$FULL_HEAD_SHA" "$STAGING_ORIGIN"
```

### Recovery and rollback

- Both `SIMPLE_SETUP_WORKSPACES` and `SHOP_HISTORY_WORKSPACES` must contain the selected workspace ID. The latter defaults to empty. Owner membership, active local business and allowed plan are checked on the server. Test the flags with a synthetic shop first. A wildcard applies only during isolated tests.
- New data goes to ShopPageVersion with a compound unique index and an expiry index. No backfill. When a public page changes or is hidden, the last three outgoing profiles remain available for up to 30 days. A restore retains one prior private draft for up to 24 hours, valid only until the next edit or decision. Expired records are inaccessible even while MongoDB is waiting to remove them. Retained profiles can include public photos and contact details. Apply the existing access, retention and deletion process before including real people.
- Restores and reversals increment the revision, invalidate the test quote and reverse any affected test reservation. Live content, address, inventory, orders, payments and subscriptions remain unchanged. Only a subsequent owner approval can publish. Audit records refer to IDs and versions. Previewing a copy does not trigger a model call.
- Remove the workspace from SHOP_HISTORY_WORKSPACES to stop new captures and recovery. Preserve existing data and indexes. Disable the preview pairing by removing the build variable and rebuilding. Stop an isolated staging service before changing its safeguards. Keep live traffic and legitimate callbacks on the current production service. Never use a production credential to work around a missing staging resource.

## Local acceptance run on 31 December

Candidate code fe837f5, Node 24, Chromium, disposable MongoDB 7 replica set. No live money, domain registration or identification documents.

- 300 server tests, 7 upgrade tests and 92 client tests passed. Zero skipped. Client lint passed. Both runtime dependency audits reported zero known vulnerabilities.
- The root Amplify build, quick signup build, adaptive home build and isolated preview target build passed. The staging process started with its workers, returned the expected health and revision, then shut down cleanly.
- The launch, account, history, billing, commercial and rehearsal fixtures passed. The restore recovered 34 synthetic documents with zero failures. Twenty parallel simulated launches exercised rollback and retry. Paid transports used test doubles.
- Both browser fixtures using the Express API passed. Mobile checks covered private recovery, owner consent, COD, delivery withdrawal, return, refund and stock conflict. Separate responsive fixtures passed 19 store and navigation scenarios and 3 adaptive entry scenarios.
- The first combined account and history run reached the API request limit. History now has its own disposable fixture and CI step. The production limiter is unchanged. Fixed a build configuration lint failure before the final run.

The [PR checks](https://github.com/Hemu12344/growbhaya/pull/33/checks) are tied to the pushed head. Review the exact commit there. No local result substitutes for that check.
