# Phase 5 · Client reports

## Staging rollout

Back up your database. Apply migrations through 0008 before enabling the new worker. Use Node 24, npm ci and the existing release checks. Sharp 0.35.6, already present through Next, is now a direct dependency for image normalization. Install its native binary for the target platform.

No schedules are created during migration. The default schedule is daily. For live reports schedule /api/worker/reports every five minutes as described in OPERATIONS.md. External scheduler deployments can use the same authorization as the monitoring worker and should disable the matching Vercel entry. Configure Resend using a verified sender. Test on a separate staging database with a controlled inbox before enabling real client schedules.

## Using reports

1. In Settings, Agency owners can upload a PNG or JPEG logo up to 512 KiB and 4 megapixels. SiteCare converts it to a small JPEG on white. Upload a file to replace an older external logo URL. Remote images are never fetched. New paid reports show the agency name. Agency reports also include the uploaded logo. Free reports use SiteCare branding.
2. Generate a client-specific report from Reports. Preview opens the authenticated PDF in a new tab. Downloads are also available. Existing snapshots are not rewritten. New report URLs include only the website origin. Only include work notes if they are appropriate to share. Public links remain off until explicitly enabled.
3. For Starter or Agency accounts, an owner can choose a client, review its stored email and linked sites, check approval and enable monthly delivery. The first run is due at 08:00 UTC on the first of the next calendar month for the preceding UTC month. Site status and certificate health reflect generation time. Client scope uses sites assigned when approved, including their history during the reported month. Review assignments before enabling, particularly after transfers.
4. Automatic delivery includes task titles but excludes work notes and detailed incident diagnostics. A private report is saved before sending the PDF attachment. An emailed copy cannot be revoked. Stop delivery prevents subsequent runs and cannot cancel a message already handed to the provider.

## Operations

A run claims at most five schedules sequentially, stopping new claims after 30 seconds. The sender rechecks approval, role, current paid subscription, exact site IDs and contact address. Changes block delivery. Remove a stopped schedule, review details and approve again to restart next month. An address must be correct before approval. The application does not verify ownership of a client inbox.

The queue keeps the same private attachment and provider idempotency key across retries. It retries at ten-minute intervals with four attempts maximum and stops stale retries after 20 hours. Files over 3 MB require manual review. Failed jobs remain visible in Reports. A provider receipt means accepted, not guaranteed inbox delivery. If a scheduler was unavailable for multiple months, review missing periods manually. After success the next due date advances to the next calendar month.

Before rolling back the app, disable the reports scheduler and review pending jobs. Preserve private snapshots and do not drop database history. To run the optional isolated migration tests, install @electric-sql/pglite@0.6.3 under the checks directory and run node checks/delivery.mjs from SiteCare. No live provider is required.
