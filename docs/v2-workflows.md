# Private work trackers for local businesses

This review branch extends the local journey. It creates no sample customer, public site, order, bill or automatic follow-up. A business may already have a site or store. Its owner can also open the tracker from Customers.

## Try it with invented data

Open the local business entry and choose **Manage my work**. Enter only basic public business details on the first form. After verification, describe a process in general terms or build it yourself. A model request uses the reviewed process description and interface language. Keep all personal data out of it. Speech recognition is optional and may use the device provider. The tracker service does not include CRM records, owner profile, stored values or other workspaces in a model prompt.

The owner can edit the proposal or start blank. Choose at least two steps. The final step means complete. Review and approve before saving. Every record has a title, current step, optional customer link and optional date. Choose up to eight more fields. The record must match the approved field types. Once records exist, edit the title or append fields. Earlier steps and fields stay fixed to preserve meanings.

Open **Compare amounts** after adding two INR fields. Select the two operands in order. Only filtered records with both amounts entered contribute to the difference. An explicit zero counts. A blank does not. This is a read-only calculation in paise. The underlying values are user entries, with no bank or payment verification. Follow-up dates use India time and show inside the app.

## Controls and boundaries

* Only the verified workspace owner may use this API. Each read and write checks the active business and owner. Existing customer names are drawn from the latest 500 entries in that business. Linking a lead does not change CRM visibility. The separate tracker collection does not appear in the storefront.
* A transaction checks versions and approval, serializes creates by business, saves the change and writes an audit entry with identifiers and revision. Refresh after an edit conflict. No private record text in change events. Deletion removes the current record. This does not erase existing CRM entries, backup copies or audit identifiers.
* Provisional caps per business are 1, 2, 5, 10 and 20 trackers on Trial, Starter, Growth, Agency and Enterprise respectively. Up to 250 records per tracker, seven steps, eight fields and INR 999,999.99 per amount. Plan expiry blocks changes. An accepted AI suggestion spends one setup credit within the existing provider budget. See [model controls](v2-models.md).
* Reject unexpected keys, executable markup, invalid dates, duplicate labels and common private-data patterns. Pattern checks cannot recognize all private details. Use synthetic examples only during review. Do not store identity papers, card data, account numbers, credentials, sensitive financial or medical records. No file uploads, arbitrary code, credit decisions, accounting ledger, regulated processing or access delegation.
* Before a real pilot, verify the intended provider, retention and privacy terms, authorization, at-rest protection, recovery, data deletion and application logs against the deployed configuration. Classify any new data or high-risk action before adding a dedicated integration. Do not infer legal compliance from these tests.

## Recheck

Use the isolated Mongo replica and built client in the launch readiness fixture. Run the server dual registration script with the flags `--v2 --work`. It exercises signup, the real API, a simulated model response, approval, field editing, reload, conflicts, caps, denial of invalid links, amount comparison and mobile and desktop review. The test issues no real messages or payments.
