# Growbhaya pilot and release decision · 1–15 January 2027 IST

This replaces the milestone dates of the [three-week plan](three-week-launch.md). The target is a production decision on 15 January, conditional on evidence for the exact release. Keep production unchanged if a required check is pending, a result is unknown or a participant safety issue is open.

## Starting point · 1 January

- Phase 2 PR #30 was merged. The open review is [#47](https://github.com/Hemu12344/growbhaya/pull/47). Main, both public frontend origins and the live Render deploy matched 0a47a79. The read-only production probes passed public routes, API health, site metadata and login/session preflights on both domains.
- At fb3e1c7 all six GitHub Actions jobs were green. [Amplify](https://github.com/Hemu12344/growbhaya/runs/164155179202) remained in progress. The account previously reported branch exhaustion. Verify the latest AWS deployment error in Amplify rather than inferring the cause from a pending check. One production web service was visible in Render. No isolated service or field records were verified.
- The review branch now checks the identity of both CI events, each workflow, job, revision and repository. It verifies the API marker across seven preview paths and staging markers on both health responses. The local fixture builds separate preview assets and exercises the actual staging middleware against a disposable replica-set database. There is no promotion step in the test.
- The owner now has a staging-only Pilot tab with fixed anonymous slots, explicit consent, first-attempt measurements, revision checks, transactional audits and retry protection. Rehearsal results cannot satisfy a field pilot. A corrected entry does not clear a prior safety incident. Trials, subscriptions, store records and existing account permissions have no backfill or schema migration.

## Order of work

Budget estimates are engineering days. Provider lead time, account approvals and recruiting are external dependencies. The dates are checkpoints. Re-plan the release if any predecessor remains blocked.

| Dates | Dependency and scope | Exit criteria | Effort and main risk |
| --- | --- | --- | --- |
| 1–3 Jan | P0. Verify AWS preview capacity, isolated Render service and pilot database. | Exact candidate builds on both hosts. All six Actions checks and exactly one Amplify check pass. Same revision and dedicated preview API on every checked page. Both production origins denied on staging. | 1–2 days. AWS quota and staging credentials. |
| 4–5 Jan | P0 after pairing. Rehearse login, isolation, recovery, sandbox billing, rollback and owner controls. | Test all three entry paths. Replayed proof fails, MFA and recovery work, revoked membership denied, one payment callback grants once, refund reconciles, synthetic restore preserves stock, order and feedback. Test signup and checkout pause then resume. | 1–2 days. Delivery and recovery providers. |
| 6–8 Jan | P1 and Simple after P0. Own shop and three independent first-time shopkeepers. | Each uses five items, owner approval, visibility check and sandbox order without help. Time to preview at most ten minutes with at least 50% fewer manual inputs versus the equivalent previous flow. Confirm the buyer enquiry, QR and link retirement separately. | 2–3 days. Device input and onboarding friction. |
| 9–10 Jan | Growth after Simple. Two existing sites with permission. | Each records a supported baseline within five minutes, approves and implements a change, confirms it on a second crawl of the same URL and tracks a lead to a real status. | 1–2 days. Crawl and attribution delays. |
| 11–12 Jan | Advanced after Growth. One agency, three authorised businesses. | Demonstrate quota-bound scheduling, two comparable periods, review assignment, per-client export, cross-client denial, recipient verification and withdrawal. | 1–2 days. Wrong-recipient or stale-report exposure. |
| 13–14 Jan | Freeze release scope. Reconfirm on the exact build with the owner. | All seven field slots meet targets. No incidents, material regressions or unresolved launch defects. Verify twenty concurrent synthetic provider jobs, budget enforcement, webhook replay, restore and a timed rollback with both previous components. Record costs and support coverage. | 1–2 days. Late changes invalidate evidence. |
| 15 Jan | Release decision after all previous rows. | Required CI, peer review, hosting, pilot and rollback evidence are complete. Owner approves the exact scope. Use the normal protected release process. Start with the tested cohort, verify both domains and Render, then widen only on healthy results. | Half a day plus monitoring. Stop if any gate is missing. |

## Operating the candidate

1. Inspect the account's current Amplify deployments, preview ownership and branch quota in ap-south-1. Preserve the production branch, both domains, active PRs and DNS. Resolve capacity through a quota request or approved retirement of confirmed obsolete previews. Do not create retry branches, disable checks or assign a production API to a preview.
2. Provision a separate empty replica set or isolated Atlas project for the pilot. Give the staging database user access to its pilot database only. Configure Render using the [existing staging contract](three-week-launch.md#operating-the-pilot). Use fresh keys in the host secret store. Do not copy a production environment group. Omit real delivery, AI, registrar and gateway credentials. If approved, a dedicated test-only SMTP capture can use sandbox.smtp.mailtrap.io over TLS. Without a capture sink, keep hosted inbox tests marked blocked.
3. Build the preview with VITE_PREVIEW_API_URL set to the dedicated Render API ending in /api. Use the approved preview URL as CLIENT_URL. Enrol only the test workspaces in the [merchant](merchant-counter.md) and [agency](agency-review.md) pilots. API tests may use fake OTP transport only in the isolated test process. Device autofill, approved WhatsApp templates, sender and receiving-device behaviour require separate evidence. Keep live SMS and WhatsApp disabled unless approved. Do not simulate customer identity in a hosted session.
4. Use the read-only probe from a trusted machine with Node 24 after checks settle. On a network with a managed proxy, Node supports --use-env-proxy and --use-system-ca. Never disable certificate verification.

```sh
node server/scripts/pilot-status.mjs 47 "$FULL_HEAD_SHA" "$STAGING_ORIGIN"
```

Exit 1 means a gate is open. Exit 2 means evidence was unavailable. Exit 0 verifies the technical pair only. Review branch protections, stale approvals, current base, operator permissions and manual pilot outcomes separately. GitHub jobs from a different commit or release cannot be reused.

## Field protocol

- Use PILOT_OBSERVATIONS_MODE=rehearsal on staging for a dry run. Use field only for consented first attempts on the verified staging build. Keep this setting empty elsewhere. The local test environment permits rehearsal only. Production cannot enable the recorder. An authenticated platform administrator opens /owner?tab=Pilot and selects the correct anonymous slot in the same operations workspace.
- Explain the task without showing how to complete it. Record consent separately from any customer identifying details. Use the same five-item list for the old workflow and the new one. Count one deliberate field entry, spoken response, photo selection, tap or correction as one input. Do not count passive waiting, system autofill or an automatic transition. Round elapsed minutes up. Record assistance and incomplete steps honestly. Customer input prompts follow the selected language. The operator screen uses English.
- Time creation up to the private preview for Simple and the first baseline for Growth. Complete the subsequent actions before logging the attempt. Use sandbox orders and synthetic buyer data. Mark a safety incident for unintended publication, a real payment attempt or access outside the authorised workspace. Never collect raw Aadhaar, identity documents, credentials, OTPs or participant contacts in the observations.
- Different builds, workspaces and modes have separate results. Correct data entry errors only. Do not convert a failed first attempt into a successful repeat. Each correction retains the previous and updated measurements in the audit history. A new release candidate needs fresh evidence. This scorecard records operator observations. It cannot change live flags, approve a release or establish revenue or ranking gains.

## Recovery

Before rollout retain both prior known-good releases, their configuration and a verified database recovery point. If identity, payment, access or data integrity fails, halt enrolment and new checkout through Operations. Keep valid signed confirmation and reconciliation processing available. Turn off the affected workspace pilots and restore the previous frontend and compatible backend through the provider rollback paths. Recheck both public origins, sign-in, existing subscriptions, one sandbox order and workspace isolation. Never overwrite production with a fixture. Record the incident, build IDs, recovery time and accountable review before reopening.

## Dedicated Render service for PR 47

The [pilot Blueprint](../render.pilot.yaml) targets a new `growbhaya-pilot-pr47` web service in Singapore on the free plan. Auto-deploy is off. Validate the proposed resources before syncing. The only expected change is a new staging service. Never attach the production service, environment group, domain or database. Free compute can sleep and shares workspace quotas. Warm it before timing any rehearsal.

1. Use an isolated MongoDB replica set with an SRV connection and a new authenticated user whose sole role is `readWrite` on a database named `growbhaya_pilot_47`. Limit network access to the service. Confirm project separation independently. A database name alone cannot prove this.
2. After checks pass on the candidate, select the review branch and `render.pilot.yaml` in Render. Set `PILOT_APPROVED_REVISION` to the full tested head SHA, `MONGO_URL` to the isolated URI in the host secret store and `CLIENT_URL` to the exact Amplify PR 47 origin. Do not paste credentials into chat, git or a ticket. Render generates separate JWT and MFA secrets. A later Blueprint sync leaves existing placeholder values alone. For each new head update the approved revision in the staging service and deploy only that verified revision.
3. The dedicated start command checks the service, branch, revision, preview origin, staging flags and credentials, then reads the replica set and role status before loading workers. It stops on a mismatch. No external integration is provisioned by this file. Set the dedicated preview API only on Amplify previews, verify the paired URLs with the command above and use sandbox accounts. The initial setting is rehearsal only. A capture mailbox is still required for hosted email verification.
4. Revert by stopping the staging service and removing its preview API binding. Retain the prior approved revision for a tested rollback. Do not reuse the pilot secrets or any staging records in production.

Validated locally against Render's published Blueprint JSON schema. Unit tests cover wrong PR, wrong revision, broad roles, missing safeguards and a standalone database. An authenticated disposable MongoDB 7 replica set accepted the restricted role. The hosted service and actual provider settings still require verification.
