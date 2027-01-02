# Merchant home and workspace navigation

## Pilot scope

This change reuses the authenticated shop, market, leads, reporting and fulfilment services. It adds a read-only home summary. It does not create a second catalogue, change a plan, publish a website, accept an order or give anyone additional access.

| Entry | First decision | Acceptance test |
| --- | --- | --- |
| Local owner, no listing | Check the items suggested from the spoken or typed offer | Three distinct valid items appear as 3 / 5 on trial, with no link. Open the catalogue without retyping. Prices are optional. |
| Local owner, approved listing | Share the link, copy it or show the QR | A buyer opens the current approved version. New edits stay private. Hiding the link makes it unavailable and removes sharing after refresh. |
| Local owner, enquiries | Contact the customer | A new enquiry opens the selected shop's New filter. No payment or order is inferred. |
| Local owner, eligible order tools | Review returns, pending orders, enquiries, then empty stock | Show the first eligible task. Exclude payment tests, unpaid gateway attempts and refunded orders from pending confirmations. Return requests use their separate support queue. |
| Growth | Investigate search evidence and leads for one website | Show Search & leads and the website desk. Opening All workspace insights loads the previous summary. |
| Agency | Choose a client and review its report | Show Clients and the client desk. Portfolio, report and review entitlements still apply. |

Trial is a 30-day, five-item enquiry store. A buyer can select items and request a response. This is separate from paid checkout, delivery and hosting. A catalogue can go public only after the owner reviews it. Payment, domain, owner approval and business verification controls continue to govern managed hosting. Sharing opens a WhatsApp conversation chooser. The merchant decides who receives the link and whether to send.

## Evaluation

The comparison task for Dukaan and Shopify is time from a fresh start to a buyer enquiry. The task for Wix and Hostinger is changing the catalogue or design on a phone without retyping the product list. Voice assistance, a builder and WhatsApp alone do not establish a competitive advantage. Growbhaya's hypothesis is that a merchant can start selling by enquiry in Hindi or Hinglish before arranging a domain, then use the same shop context to prepare a managed website.

Before wider rollout, observe at least five independent merchants on their own phones with test contacts. Target four unassisted completions within five minutes to the approved link, no accidental publication, and correct identification of an enquiry versus a paid order by all participants. Measure retries at the second identity check, keyboard support and time to find the first enquiry. Record only aggregate outcomes with consent. Independent sessions, actual handset OTP delivery, competitor timings and live checkout remain unverified.

## Release and rollback

1. Ship the additive API first. Leave MERCHANT_HOME_WORKSPACES empty. Enrol one exact workspace ID on a paired staging deployment. Only a local owner with the existing setup and active business guards can receive the summary. The wildcard works only in the test environment.
2. Use OUTCOME_DESK_WORKSPACES for professional desks. Keep client reporting and approval pilots under their existing separate flags. A team selection affects navigation and does not unlock a paid tool.
3. Verify the listed cases on narrow and desktop screens. Check that another business, an unrelated workspace and simulated payments contribute no pending actions. Review [authentication prerequisites](whatsapp-authentication.md) separately.
4. Clear the relevant allowlist and refresh the session to restore the previous home. No database migration, link reset or order rewrite is required. Disable WhatsApp authentication separately while preserving an approved path for pending verification.

## Engineering evidence

Local test coverage lives in the two merchantHome unit suites, the dual-registration browser suite, and the release fixture with design and desk pilots. Fixtures use synthetic accounts, a loopback replica set, fake delivery and no external order or payment calls. The paired browser checks cover 320, 390 and 1280 pixels. Retain hosted checks and paired staging as release gates.
