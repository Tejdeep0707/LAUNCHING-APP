# Production checks and rollback

## Release gates

Use SiteCare as the repository root for the included GitHub Actions workflow. With Node 24, run npm ci, npm run lint, npm run typecheck, npm test, npm run build and node scripts/smoke.mjs. The smoke script starts the production build on loopback port 43817 with a disposable scheduler credential and empty service and mail credentials. It never authorizes a worker run.

The repository includes separate local database checks. From SiteCare run npm ci --prefix checks and then the following command in Bash.

```bash
for suite in db monitor storage delivery access notifications health; do
  node "checks/$suite.mjs" || exit 1
done
```

## Staging first

1. Verify a current backup and restore it into an isolated project. Disable real mail, billing and external scheduler traffic. Confirm the restore contains expected workspace counts and access controls.
2. Apply migrations through 0010, then 0011_worker_health.sql before deploying Phase 8. Existing deployment credentials stay in the deployment secret store. Verify HTTPS app origin, auth redirect allowlist, database keys and verified sender. Vercel requires its native cron credential for automatic bearer headers. Confirm 60-second function support and choose a scheduler below.
3. Check GET /api/health/live for HTTP 200. Use this endpoint for process checks. Verify an unauthenticated worker request returns 401 when credentials are configured.
4. Run each scheduled route on isolated test data with a mock mail transport. Check structured scheduled_job log entries. Confirm the configured scheduler reaches all three routes without redirects. Confirm weekly restore drills and assign an on-call owner before launch.
5. Use GET /api/health/ready with a dedicated HEALTH_CHECK_SECRET in the Authorization bearer header. Generate it independently of CRON_SECRET and WORKER_CRON_SECRET. Give uptime monitors only the health credential. Keep all credentials out of URLs and logs. Poll once per minute. Expect 503 until all three schedules succeed. Allow two five-minute cycles after first deployment. Use readiness for alerting only. Blocking scheduler traffic on readiness prevents recovery.
6. Check a test workspace login, dashboard, report download and cross-workspace denial. After staging sign-off, repeat the migration and deployment order against a backed-up production project. Watch at least two full cycles.

## Responding to alerts

- A 401 indicates rejected credentials. A 503 without a reason can mean a missing endpoint credential or a health secret reused for worker execution. Check secret bindings and redeploy after rotation.
- Configuration checks cover presence of core credentials, an HTTPS prefix and basic sender checks. Verify actual mail acceptance separately. Database failures include timeouts, missing migration and permission errors.
- A stale list identifies missing successes beyond three minutes for run or fifteen minutes for storage and reports. Check scheduler invocation logs, function timeouts and queue backlog. For run, inspect monitor_health using restricted operator access. An incomplete run can have processed some records.
- A heartbeat_error means work may already have completed. Reconcile job records before replay. The three heartbeat rows record the last successful scheduled HTTP calls. CLI jobs do not update them.
- If regressions persist, restore the Phase 7 app and scheduler configuration together. Leave the additive table in place, suspend the new readiness alarm and verify the previous monitor_health and scheduler logs. Avoid restoring a whole database over new customer writes.

## Scheduler selection

Set SITECARE_SCHEDULER in the production build environment and redeploy. Preview builds register no jobs. Check the deployed schedule in Vercel after changing modes.

- daily is the Hobby-compatible default. Monitoring, storage and reports run once per day in the 00, 02 and 04 UTC hours respectively. This fallback is for testing. It cannot provide timely alerts, reliable retries or regular report delivery. Health checks will report stale jobs between runs.
- external disables Vercel schedules. Use a trusted scheduler with authenticated HTTPS POST requests to /api/worker/run every minute and /api/worker/storage and /api/worker/reports every five minutes. Use WORKER_CRON_SECRET as a bearer token and disable redirects. Verify all three successful heartbeats before launch.
- frequent enables the same one-minute and five-minute cadence on Vercel with CRON_SECRET. Requires a plan supporting subdaily execution.

Use external or frequent for live monitoring. Check hosting usage and commercial eligibility before launching. Run node --test scripts/schedules.test.mjs to verify all modes.
