# SiteCare access and recovery

## Before release

Back up the database and apply migrations through 0009 in a staging Supabase project. Deploy the matching app after applying the migration. Do not combine the old immediate-add UI with these policies. Verify the existing owners and resolve any previously ownerless workspaces before rollout. The migration prevents deleting the final owner, including via user deletion. Another confirmed owner must join first.

Configure one canonical application URL with HTTPS in production and use the same origin for all sign-in, signup and recovery pages. Redirect alternate domains to that origin before users start authentication. Allow the exact SiteCare callback path in Supabase Auth, including the onboarding and reset query parameters and any PKCE flow identifier. Use Supabase's confirmation URL in the email templates. Enable verified email signup, secure email changes, password policies and Auth rate limits in the provider. Keep service credentials server-side. For invitation notifications, use a verified Resend sender. No invitation email is sent by the migration.

## Account recovery

Use Forgot password from login or Reset account password under Settings. Open the latest email in the same browser. A successful Supabase recovery exchange creates a ten-minute, HTTP-only, signed proof bound to that access token. Session replacement, token refresh or expiry requires a new link. The password form requires 12–128 characters and a matching confirmation. SiteCare requests global sign-out after a password reset and tries local sign-out if provider-wide revocation fails. Existing access tokens can remain valid to expiry. The Settings page also offers revocation of other sessions.

## Workspace access

Owners invite a teammate in Settings. Select Member for ordinary work or explicitly authorize Owner to grant full workspace administration. Pending invitations reserve a seat for seven days. An owner can revoke them. The database permits 30 invitation creations per workspace in a rolling 24-hour window. It checks the existing plan and active seat limit on creation and acceptance. No payment code changes are required.

The email points to /workspaces and contains no bearer token. If delivery is unconfirmed, an invitee can still open Workspaces using the exact invited address. Invitations are only available to the verified matching Supabase account. New users can join without creating a separate agency. Acceptance switches the default workspace. Users can open another membership or decline an invitation from that page. Switching is account-wide. Reload other tabs before editing. Removing an owner invalidates their pending invitations. Member removal requires confirmation. To hand over ownership, invite the replacement as owner, wait for acceptance and have the replacement remove the previous owner.

## Validation

Run npm ci, npm test, npm run typecheck, npm run lint and npm run build. From SiteCare run node checks/access.mjs with @electric-sql/pglite@0.6.3 installed under the checks directory. The disposable database simulates authenticated users. Use separate owner and member accounts in staging to verify provider email templates, actual delivery, cross-device sign-out, concurrent acceptance, workspace switching and member removal. No production service was contacted during local tests.

For rollback, stop new invitations and preserve the last-owner guard. Restore a compatible UI. Do not blindly revert privileges or drop invitations. No migration is applied automatically by the app.
