# Private V2 review

This test build pairs the full web client with a limited set of application routes from one approved revision. It is disposable. Use fictional details only. The release gates for Amplify and production still apply.

## Opening a review

Use the temporary code at the private preview origin. Open a new store, new website, existing site or agency. Each choice creates a separate synthetic owner in the current review session. The normal password endpoint signs them in. Use the banner to switch workspaces. Return to the chooser and lock the preview when finished.

Store and website owners describe their work, choose their channel and approve a private setup. Existing sites cannot trigger crawls. Paid AI, outbound messages, registrations, checkout and live carrier actions are intentionally inaccessible here. Use the isolated integration suite for the other features. The review does not replace a full preproduction environment.

## Running the separate Render service

- Only use the free Node web service growbhaya-stage-v2 on feature/isolated-v2-stage. Disable automatic deploys. No environment groups, secrets from production, workers or external database.
- Build with `bash server/scripts/stage/build.sh` and run `node server/scripts/stage/start.mjs`. Use Node 24 and readiness path `/api/health/ready`. The build checks the pinned SHA and MongoDB binary checksum. The app connects to the local replica set with one restricted role. No persistent disk.
- Set PILOT_APPROVED_REVISION to the full reviewed Git commit, STAGE_UNTIL to a UTC ISO date up to eight days away, and STAGE_DIGEST to the SHA-256 hex digest of 32 freshly random bytes encoded as a base64url string. Hash the printable string without a trailing newline. Share only the printable code through a private channel. Never commit it.
- Run `node server/scripts/stage/verify.mjs "$STAGE_URL" "$REVISION" < "$PRIVATE_CODE_FILE"` with an independently trusted service URL. The test creates disposable owners, saves a private draft and revokes only their sessions. Do not run continuously. Render free hours and build minutes are shared with other services.
- The six-hour cookie is scoped to this host and process. Sleep, restarts and new builds reset sessions and test data. At the deadline the gate denies access. Suspend the review service in Render when done to reclaim its usage. For early revocation rotate the digest and restart.

## Provider evidence

Run `NODE_ENV=test node server/scripts/provider-proof.mjs` only as a separate private test job. Use dedicated test projects with minimal permissions. Do not add these credentials to the review service. It reads public Google discovery and signing keys by default. Optional inputs are as follows.

| Read | Test job variables |
| --- | --- |
| Exact model in first page of available models | PROOF_OPENAI_API_KEY and PROOF_OPENAI_MODEL, similarly for GEMINI, ANTHROPIC and PERPLEXITY |
| Razorpay test orders | PROOF_RAZORPAY_KEY_ID (rzp_test_ only) and PROOF_RAZORPAY_KEY_SECRET |
| WhatsApp test sender ID | PROOF_WHATSAPP_PHONE_ID, PROOF_WHATSAPP_GRAPH_VERSION and PROOF_WHATSAPP_ACCESS_TOKEN |
| Match test AWB through the app carrier adapter | PROOF_SHIPROCKET_TOKEN and PROOF_SHIPROCKET_TEST_AWB |

The script uses fixed endpoints and GET requests. It prints statuses only. Exit 2 means at least one result is missing or unverified. An absent model in a paginated result is inconclusive. A successful read cannot establish real generation, sign-in, OTP receipt, payment or delivery. For release require separate evidence of a budgeted synthetic design and credit settlement, Google and OTP session rotation on a test device, signed test checkout and refund reconciliation, and shipment updates against a dedicated test order. Keep customer data and all raw provider payloads out of reports.

See [P1 provider checks](p1-provider-outcomes.md) for dedicated, opt-in generation, authentication, test checkout and matched delivery checks.
