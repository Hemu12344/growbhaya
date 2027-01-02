# Adaptive business experience: release checklist

The feature branch implements scoped dashboard preferences, premium page drafts, storefront orders, anonymous analytics and a test-only merchant payment flow. It is not an activation of live merchant payments.

## Environment
- Deploy the tested commit to a non-production environment using an isolated MongoDB database that supports transactions.
- Generate a separate cryptographically random 32-byte hex value for `STORE_PAYMENT_ENCRYPTION_KEY` in the backend secret manager. Never store the key in Git, browser code, or public configuration.
- Keep `STORE_TEST_CHECKOUT` unset or false by default; explicitly set true only for the approved test environment.
- Merchant owners connect their own Razorpay test API credentials. Growbhaya subscription credentials are not used.
- Configure each merchant's test webhook URL and secret from Store management. Select payment.captured, order.paid, refund.created, refund.processed, refund.failed. Enable automatic capture in the merchant TEST account.
- Webhook and key rotation, live payments, automated refunds, custom DNS and code export are not enabled by this release.

## Acceptance checks
1. Create two workspace accounts. Select different dashboard modes and language options; reload, switch workspaces and use separate devices. Confirm preferences cannot leak.
2. Publish a draft page with a permitted plan. Check draft isolation, custom path, shop navigation and image uploads. Trial and Starter must not access store endpoints. Verify a downgrade stops new store orders.
3. Open a published page in a second browser, visit several sections and submit an enquiry with consent. Verify only broad traffic attribution and aggregate counts are recorded; confirm the enquiry appears in the correct CRM.
4. Place a manual order, retry the same reference, change products/quantities and try insufficient stock. Verify exactly one order and lead, correct authoritative totals and transactional stock changes. Cancel a pending manual order and verify stock is restored exactly once.
5. Start a separate TEST checkout, complete with test details, close and reopen the browser, reconcile. Confirm TEST orders never affect real revenue, fulfilment, lead count or inventory. Check tampered signatures/amounts, failure, duplicate and out-of-order webhook deliveries.
6. Refund a test payment from the merchant dashboard, reconcile, and verify its status. Test partial and full refunds. Do not enable live payments based solely on successful CI.
7. Check that the default configuration cannot initiate test or live checkout and that a merchant account cannot be swapped while earlier payments are linked to it.
8. Enable appointment requests, submit two requests for the same time and confirm one. Verify the second cannot be confirmed for that slot; confirm status from the visitor page and lead CRM. Requests are not automatic reservations.
9. Run GitHub Actions plus browser/API acceptance checks before merging into the Amplify/Render-connected production branch.

## Known follow-ups
Live settlement onboarding, merchant credential rotation, automated refund initiation, multi-staff appointment capacity, full interface localization, custom domains, customer GitHub export, and arbitrary bespoke AI layout generation remain separate work. Existing starter premium publishing access is retained rather than removed from current customers.
