# Alert operations

Apply supabase/migrations/0010_notification_management.sql after 0009 in staging before deploying the corresponding dashboard and worker. Keep the existing worker schedule. No new service or configuration is required. Existing workspaces keep certificate warnings enabled by default.

Owners manage recipients and toggles in Settings. Members can read the workspace history. Each history row represents one notification, with the claim count, latest attempt time and outcome. Claims include interrupted runs. The final claim starts as failed until confirmed, so refresh before investigating. Accepted means Resend returned a message ID. Check provider logs for bounces.

The worker checks the current address, pause state, incident or certificate, preferences and age when claiming. Changes after claim cannot recall in-flight mail. Suppressed items are terminal. Changing the recipient does not forward existing mail or regenerate a warning for the same certificate once its deduplication key exists.

Automatic attempts use the existing 1, 2, 4 and 8 minute delays, subject to worker cadence. After the fifth claim, wait at least one minute, check provider logs and fix mail configuration if needed. An owner can queue one additional attempt before the alert reaches 20 hours old. The worker keeps the original idempotency key. Older items and legacy failures without a claim timestamp cannot be retried. Check the site directly after a prolonged outage.

From SiteCare run node checks/notifications.mjs with the checks dependencies installed. In staging, verify owner and member views, change the notification address with a test message pending and verify suppression. Use a mock mail transport. During rollback pause dispatch, restore the previous application and retain the additive schema and claim safeguards until reconciliation.
