# WhatsApp authentication pilot

Use a Growbhaya platform sender with approved Meta WhatsApp authentication templates. Merchant inboxes, chat permissions and marketing connections are independent. No credentials, phone numbers, message bodies, receipts or OTPs belong in logs or in this repository. This increment does not register a provider or enable paid delivery.

## User journeys

- For a new local shop, select a language and business type. The mobile step offers WhatsApp first, with explicit SMS switching only where SMS is independently approved. After proof, choose Google or email, then verify the inbox. The first mobile proof cannot sign anyone in.
- Google and email are also available below WhatsApp. Taking this path first uses the restricted email-first session. A new local account must complete the mobile check after the inbox check. Both are enforced on the API. Professional registrations retain the existing email-first journey.
- A returning user enters a verified mobile number or email. An explicit WhatsApp action requests one code from the registered number. A password, Google or email remains available. Normal MFA, membership, account status and session-version checks still apply. A public catalogue phone is never a login identifier.
- The web client requests the standard one-time-code keyboard hint. On platforms that support an OTP suggestion, select it. Otherwise use Copy code in WhatsApp, paste or type. The sixth digit submits once and the server must confirm before the next screen. WebOTP listens only on an explicitly selected SMS flow. The browser cannot silently read WhatsApp. The native Android one-tap or zero-tap integration needs a separate app and is outside this web pilot.

## Deployment gates

Keep WHATSAPP_OTP_ENABLED false through isolated tests. With NODE_ENV=test the only allowed implementation is app.locals.sendWhatsAppCode in the fixture. Development and staging cannot use the paid sender. Before a live pilot, confirm all of the following.

1. The platform owns a verified WhatsApp Business sender and a dedicated least-privilege sending credential. Store WHATSAPP_OTP_ACCESS_TOKEN and WHATSAPP_OTP_PHONE_ID in the backend secret store. Set the supported WHATSAPP_GRAPH_VERSION. Do not use a customer's token.
2. Configure approved authentication templates with the copy-code button, a five minute expiry and actual supported locales. Set WHATSAPP_OTP_TEMPLATE_EN and WHATSAPP_OTP_TEMPLATE_HINGLISH to approved en_US templates and WHATSAPP_OTP_TEMPLATE_HI to the approved hi template. Confirm actual device delivery, rejection handling, template language and cost with a separately authorised test number before broad rollout.
3. Retain a stable MOBILE_OTP_SECRET distinct from JWT_SECRET. Set a reviewed WHATSAPP_OTP_DAILY_LIMIT from 1 to 50. Require both WHATSAPP_OTP_TEMPLATES_APPROVED and WHATSAPP_OTP_LIVE_APPROVED. Enable WHATSAPP_OTP_ENABLED only for the approved release. Exact allowed origins are the HTTPS apex and www hosts. Never enable by changing the existing SMS compliance gates.
4. Confirm mail delivery before enabling OTP_ENROLLMENT=new and LOGIN_MOBILE_ENABLED=true. A dual verification account needs a working mobile route. Test recovery before changing an existing enrollment policy. No SMS fallback is automatic.

Signup and sign-in share the per-number daily budget, with separate global caps for WhatsApp and SMS. Attempts consume capacity before dispatch. Each challenge expires in five minutes, allows five tries and is consumed atomically. The delivery channel is stored to recheck availability. Only a Meta acceptance response enables redemption. This is not a delivery receipt.

Rollback by disabling the WhatsApp flag. Retain a previously approved channel for accounts awaiting phone verification. Existing sessions, inbox checks, MFA, password sign-in, billing and data remain intact. Do not clear outstanding verification requirements.

## Evidence

The provider contract tests exercise malformed configuration, unsupported origins, both template parameters and rejection. The isolated replica set and Chromium fixture covers WhatsApp-only signup, mandatory verification in both orders, replay, channel shutdown, password and email alternatives and automatic continuation. The existing SMS, Google and email fixtures still run independently. No live device, provider delivery, DLT registration or invoice was tested.
