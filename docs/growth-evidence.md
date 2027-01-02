# Growth dashboard verification

Both panels use the existing authenticated, workspace-scoped outcomes route. Grant access to the Growth desk only to an eligible workspace with `OUTCOME_DESK_WORKSPACES`. Each new panel needs a separate opt-in. Keep flags empty until isolated staging is verified. Use exact workspace IDs. Removing a flag restores the previous view without deleting audits, scans or reviews. No migrations or new background jobs are required.

## Website changes

Set `AUDIT_MOVEMENT_WORKSPACES` for eligible workspaces with website audit access. The desk reads the last two saved audits for the business and requested URL. To compare, require distinct saved observations, the same resolved URL and audit version, HTTP 200, a known duration for the later run and non-overlapping measurements. Each check needs a unique key and a measured result on both sides. A failed request, a missing observation or a different URL cannot demonstrate a fix. The two most recent observations are used even when they cannot be compared.

The dashboard lists all actionable findings. High priority comes first, with newly failing checks first within a priority. Review any open check to prepare the existing owner-approved task. An active review keeps its own baseline and approval time. Closing a review does not change the audit. The owner controls any external edit or publication. The comparison measures technical checks only. It does not estimate rankings or claim the change caused new leads.

To verify, use a shop with two checks of one URL. Confirm the before and after evidence and group counts. Choose a still-open issue, then a regression and approve it. Verify the instructions download, close and reload. Duplicate measurements, first scans, redirects and overlap have dedicated tests in `server/tests/auditMovement.test.js`.

## AI answer sources

Set `CITATION_MOVEMENT_WORKSPACES` for selected workspaces. The same panel is available in the GEO tool and in the eligible Growth desk. Source access requires the existing evidence entitlement. Week-on-week comparison also requires scan comparison access. No new provider call or background crawl runs on dashboard load.

The eligible sample comes from the latest 20 completed scans. Exclude branded prompts, mock providers and incomplete, uncertain or failed results. Count the last rolling seven days, with the preceding seven days as a baseline. Only search-grounded provider citations and grounding records with a usable HTTP(S) source domain qualify for the new panel. Deduplicate each domain within an answer. Never resolve redirects or send source paths, credentials, query parameters or raw model replies to the panel. A rival name requires both a verified match in the answer and an approved competitor in this business. A mention is independent of an own-site citation.

Only unique question, model and provider pairs with identifiable evidence in both periods can show a change. Skip trends at the 20-scan cap. Treat unsupported or unresolved sources as insufficient to prove the site disappeared. Shared Growbhaya links must match the specific shop path. Filters use up to 100 recent sourced answers, 20 domains and 10 competitor names per answer. Provider and domain filters operate on the current period. A gained or lost citation describes that pair of answers only.

Validation uses anonymous example domains and seeded responses. Check the source and provider filters, both directions of change, duplicate prompts, other shops, insufficient evidence, flag-off behavior, cross-workspace denial and subscription downgrade. Production source coverage and performance on real websites remain field checks.

## Development record

- Local targeted suites passed for the editor (4), audit changes, growth progress, source comparison and GEO eligibility (20 combined). Test data was synthetic. The locked owner rehearsal saved the revised draft, kept the public page unchanged and preserved the expected credit balance.
- Chromium at 320, 390 and 1280 px exercised the private editor, SEO comparison and source filters. Paired local verification covered website review approval, portfolio reporting, sharing and revocation. The isolated staging rehearsal used the local replica set and a separate preview build.
- Release evidence belongs to the specific commit on PR 47. Before production, require both CI events, a successful AWS preview paired with an isolated Render backend, and the consented field pilot in [the release plan](two-week-pilot.md). No external merchant publication or paid provider action was performed.
