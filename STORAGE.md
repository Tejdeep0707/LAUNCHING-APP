# Phase 3 monitoring storage

## Rollout

1. Back up both the public and internal schemas. Confirm the restore process includes internal tables. Stop any legacy jobs calling cleanup_old_monitoring_checks. Migration 0007 retires this unbounded deletion function even when compaction is disabled.
2. Apply migrations through 0007 to staging. The migration creates an empty archive, leaves existing checks intact and replaces the report statistics query. Keep the internal schema outside exposed API schemas. The report query runs as its authenticated caller with membership policies on both tables.
3. Deploy the app. The separate storage endpoint uses the existing worker authorization. The default schedule is daily. Frequent mode runs every five minutes (see OPERATIONS.md). If using an external scheduler instead, use authenticated POST /api/worker/storage at the same cadence and disable the duplicate cron. Disabled mode returns a successful no-op. Remove the storage cron when unused to avoid invocation costs.
4. In staging, record representative report results and baseline sizes using supabase/operations/storage_status.sql. As the database operator enable compaction with the following statement.

```sql
update internal.storage_policy set enabled=true, raw_days=14 where singleton;
```

5. Verify results after several runs. Compare exact counts, uptime, average and p95 for the same sites and periods. Check paused sites, recent check lists, and tenant access. Repeat deployment on production only after staging and backup verification.

## Capacity and cost

The default keeps 14 complete UTC days plus today and at least 30 rows per site, including ties. Older records move atomically in batches of up to 10,000 into arrays grouped by site and UTC day. Original fields, including nulls, are preserved. No archive expiration is configured. Website deletion still cascades. Direct consumers of monitoring_checks see recent rows only. The report function reads both tiers in one snapshot. It still computes exact percentiles over individual observations, so report CPU and sorting costs can grow with volume.

At five-minute intervals the theoretical ceiling is 2.88 million moved checks per day. Persistent full batches indicate potential backlog. Check last_run for stalled maintenance. Physical database files may not shrink after compaction. Allow space for the archive, indexes, WAL and backups while migrating. Monitor autovacuum and compare growth over time. No paid infrastructure or new runtime dependencies are required by the storage code.

On the isolated 12,000-row sample, indexed raw and archived relations occupied 3,022,848 and 712,704 bytes respectively, including indexes and TOAST. Compression depends on row content, batch density and workload. These measurements do not estimate your monthly bill.

## Pause and rollback

Stop the storage cron and run the following as database operator.

```sql
update internal.storage_policy set enabled=false where singleton;
```

The combined report query continues reading archived history. To return to a raw-only application, ensure free disk space and run supabase/operations/restore_check_batch.sql repeatedly until internal.check_archive is empty. Each transaction restores at most ten batches. Verify report counts and recent lists before switching application versions. Do not remove archived data manually. total_moved is cumulative and does not decrease after restoration.

## Local validation

From SiteCare run npm test, npm run typecheck, npm run lint and npm run build. For the isolated PostgreSQL tests install @electric-sql/pglite@0.6.3 under checks and run node checks/storage.mjs and node checks/monitor.mjs. These tests simulate Supabase auth roles, use an in-memory database and skip the extension declaration as documented in MONITORING.md.
