# Growbhaya P1 provider checks

Use a private operator machine with dedicated test projects. Never add provider credentials to the review deployment. A test run does not enable production or publish a business.

## What the checks establish

| Action | Evidence required | Still needs separate review |
| --- | --- | --- |
| store or website | The selected provider returns a valid draft through the owner API and the same model settles one metered entry within the reservation | Review text, language, visual quality, accessibility and actual provider charges |
| google | Google Identity Services signs into the same temporary account twice. The API rejects reused challenges and revoked sessions. The workspace stays locked pending inbox verification | Inbox delivery and a deployed login origin |
| whatsapp | One approved authentication template is sent to the consented device. The owner enters the received code locally. The API issues a one-use proof and rejects replay | Repeat delivery, expiry and recovery on target phones |
| razorpay | The official widget returns a signed test checkout. The merchant adapter verifies the captured INR 10 payment, then checks that processed refund records total INR 10 | Signed webhook delivery from the provider to a separate HTTPS test deployment |
| delivery | The test AWB has exactly one match and Shiprocket reports Delivered | Physical handoff and buyer confirmation |

The normal CI job runs only synthetic responses. Run `NODE_ENV=test node scripts/proof/fixture.mjs` from server against an isolated loopback rs0 on port 27017. This creates and removes one random test database. No external credential is needed. A successful fixture never counts as a provider result.

## Set up the private test process

Use Node 24, the server lockfile and a clean operating system account with no application environment, render variables or CI credentials. In the server folder run `npm ci --include=dev --ignore-scripts`. Link a trusted local MongoDB server binary to `server/node_modules/mongod` for the AI and sign-in checks. The pinned Linux package and SHA-256 are in `scripts/stage/build.sh`. Use only the binary installation lines. Do not run the deployment script. The runner uses a separate authenticated replica set on 127.0.0.1 port 27179 with random credentials, then removes its temporary database on normal exit. Use private, encrypted temporary storage. Clean up after a machine crash.

Inject the following through a secret manager for this process only. Do not put secrets in arguments, shell history, browser fields, tickets or chat.

- Set NODE_ENV to test and PROOF_TEST_PROJECT to approved only for a dedicated test environment. Supply only the settings for the chosen action.
- For AI use PROOF_OPENAI_API_KEY and PROOF_OPENAI_MODEL, or replace OPENAI with GEMINI, ANTHROPIC or PERPLEXITY. PROOF_AI_SPEND_POLICY must be a reviewed JSON policy in the AI_SPEND_POLICY format with an enterprise plan, money and token limits and current rates for the exact provider/model. The Claude policy key uses claude. The temporary ledger is scoped to one run. Set a hard independent budget on the provider account before any paid request. A process restart starts a new ledger.
- For Google use PROOF_GOOGLE_CLIENT_ID for a dedicated Web client. Register http://localhost and http://localhost:31749 as authorized JavaScript origins. Use a Google test account with a Gmail or Workspace address. Use the same identity for both prompts. No Google secret is needed.
- For WhatsApp use PROOF_WHATSAPP_GRAPH_VERSION, PROOF_WHATSAPP_PHONE_ID, PROOF_WHATSAPP_ACCESS_TOKEN, PROOF_WHATSAPP_TEMPLATE_EN and PROOF_WHATSAPP_TEST_PHONE. Use a test sender, an approved en_US authentication template and the consenting operator's Indian test number in E.164 format. Set PROOF_WHATSAPP_TEST_CONSENT to approved only after obtaining permission. Use a test sender restricted to allowed numbers and a provider-side sending limit.
- For Razorpay use PROOF_RAZORPAY_KEY_ID and PROOF_RAZORPAY_KEY_SECRET. Only rzp_test_ is accepted. Use an isolated Test account set to automatic capture with no other test checkouts in progress. Only the public checkout ID reaches the browser.
- For Shiprocket use PROOF_SHIPROCKET_TOKEN and PROOF_SHIPROCKET_TEST_AWB from the same authorized test account. This is a read. The check does not book or change a shipment.

## Run and interpret

From server, run `node scripts/proof/run.mjs` for a local inventory. It always exits 2. This does not contact a provider. The earlier `node scripts/provider-proof.mjs` performs read-only network checks. Model metadata alone cannot confirm generation.

Run exactly one approved action at a time. The following are examples for a configured test environment. Each AI operation can incur charges. Use only an authorized budget.

```sh
node scripts/proof/run.mjs store:gemini:hi --approve-test
node scripts/proof/run.mjs website:openai:hinglish --approve-test
node scripts/proof/run.mjs google --approve-test
node scripts/proof/run.mjs whatsapp --approve-test
node scripts/proof/run.mjs razorpay --approve-test
node scripts/proof/run.mjs delivery --approve-test
```

AI channels are store and website. Providers are openai, gemini, claude and perplexity. Languages are en, hi and hinglish. Each run uses synthetic information and an isolated enterprise workspace. Never use customer details in this tool. Review the draft experience separately with the chosen plan and customer.

For Google and Razorpay, open the printed loopback address directly in a fresh browser tab on the same device. The widget expires after five minutes. Never expose or tunnel the listener. Only use the official Google account chooser or Razorpay Test methods. Wait for the terminal result. A response reaching the browser is only an intermediate step.

For WhatsApp, confirm SEND in a private local terminal, then enter the received code in that terminal alone. For Razorpay, identify the unique INR 10 test payment in the Test dashboard, verify it is this checkout and issue its test refund there. If uncertain, stop. Type CHECK only when processed. The runner issues no refund request. For a separate merchant webhook drill subscribe to payment.captured, order.paid, refund.created, refund.processed and refund.failed. Verify duplicate and delayed events on the isolated site.

Exit 0 reports only the evidence displayed for that action. Exit 1 means the result was unverified or interrupted. Investigate provider activity before considering any repeat request. Exit 2 signals an inventory, blocked configuration or missing approval. Retain only the redacted outcome, reviewed policy version, code revision and approval record. Do not retain credentials, account or payment identifiers, codes or raw provider responses.

## Merchant behavior

Only processed, uniquely identified refund records for the exact payment and currency count toward the total. Pending refunds pause packing, dispatch, delivery updates and completion. The buyer and merchant see a pending message. Once all previously pending rows are accounted for, a failed refund can release the hold, and a processed refund updates the settled amount. Missing evidence or conflicting totals require reconciliation in the merchant dashboard. Cash refunds use the existing manual review.

A rollback should keep dispatch paused for open refunds. Retain the three optional order fields for existing holds and reconcile them before enabling older fulfillment code.
