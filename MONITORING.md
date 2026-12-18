# Phase 2 monitoring rollout

Use staging first. Stop previous schedulers, let in-flight workers finish, back up PostgreSQL and apply migrations in order through 0006. Do not mix old and new workers. The migration seeds the queue for active websites and leaves historic alert rows alone. Only newly queued notifications get automatic retries.

Deploy the worker and app together. Choose one scheduler.

- The default schedule is daily. For live monitoring select external or frequent in OPERATIONS.md. It requires a hosting plan permitting that frequency and 60-second functions. Configure Vercel's cron bearer secret and confirm authorized invocations in deployment logs.
- Alternatively remove the crons entry before deploying and run npm run worker:run once each minute on a trusted Node 24 worker with server configuration supplied at runtime. An external scheduler can also send authenticated POST requests to /api/worker/run. Never put credentials in URLs.

## Operating limits

Checks start in groups of up to 12 per invocation. Each request has a shared 10-second deadline across resolution, redirects and response headers. Latency measures time to final headers, excluding page download. TLS details come from the same connection. A crashed worker loses ownership after 45 seconds. A later run retries uncommitted work. A target outage counts as one observation per interval and respects its failure threshold. Manual requests obey a 30-second cooldown.

At most 240 probes start per invocation. New batches stop after 34 seconds. A run drains up to 50 emails in groups of five, stopping new batches at 49 seconds. Initial and manual checks queue notifications for the scheduled worker. Retries use the same delivery key after 1, 2, 4 and 8 minutes, subject to scheduler timing. Review failed alerts with five attempts manually. Provider acceptance does not prove inbox delivery.

Use an independent uptime service to watch scheduler failure and the service-only public.monitor_health row. Alert when last_success is missing or older than three minutes, started_at remains newer than finished_at for over a minute, or summary reports a backlog. The worker returns 503 on partial failure. The heartbeat alone cannot notify you when scheduling stops.

Verify actual interval compliance and delivery on staging with controlled targets before promising capacity. Slow sites, provider quotas and database latency can reduce throughput. Check external egress restrictions separately. No production scheduler, email or database is configured by these files.

## Local checks

Run npm ci, npm test, npm run typecheck, npm run lint and npm run build in SiteCare. For the optional disposable database suite, install @electric-sql/pglite@0.6.3 under the checks directory and run node checks/monitor.mjs from SiteCare. This simulates Supabase auth roles and skips the optional pgcrypto extension line. The suite uses sequential overlapping claims, not a concurrent multi-server load test.

## Rollback

Suspend scheduling first. Preserve the queue and any pending alerts. Redeploy the prior matching application with its scheduler disabled, reconcile pending deliveries and review the migration before resuming. Do not blindly drop database history or run both workers together.
