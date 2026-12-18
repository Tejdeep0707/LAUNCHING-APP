# SiteCare update

## Staging first

1. Back up the existing database and preserve the previous application release. Use an isolated Supabase staging project. Configure secrets only in your deployment environment. The ZIP contains a blank configuration template.
2. Apply migrations in order. For a database already on 0003, apply 0004 and 0005 before starting the updated app. Migration 0004 is required for onboarding and report generation. Both use transactional SQL. Schedule a maintenance window for index creation in 0005.
3. Migration 0005 enforces new references immediately. Existing rows need separate verification. Review the list below and validate one constraint at a time during a quiet period. If any fail, investigate tenant ownership before correcting data. Never delete history as a shortcut.

```sql
select format('alter table %s validate constraint %I;',conrelid::regclass,conname)
from pg_constraint where connamespace='public'::regnamespace
and contype='f' and not convalidated and conname like '%_tenant';
```

4. Use Node 24 and run npm ci, npm test, npm run typecheck, npm run lint and npm run build. Recheck with staging settings. Verify signup, retry, member management, tenant separation, private PDF creation, optional notes, public link activation and revocation. Existing report snapshots and public links are unchanged. Review previously shared notes separately.
5. Confirm the dashboard warns after two missed intervals. This is a snapshot at page load. Reports still use UTC months and check-weighted uptime. Incomplete task or incident responses block saving. Zero observations display as no data. Staging must also test the actual Data API permissions and limits.
6. If rollback is required, keep the access restrictions and use the previous app with its server-side onboarding. Pause report generation while investigating. Do not roll back security policies automatically.

## Remaining release blockers

Phase 2 replaces the daily scheduler. Follow MONITORING.md before deploying. Payment reconciliation, renewal and expiry, outbound infrastructure policy and notification retries require further work before paid release. No hosting, database or payment changes were deployed.

## Verification

Native tests, type checking, lint and production build passed. Local HTTP checks returned 200 for home, pricing, login, signup and the sample PDF. The isolated database smoke test uses PGlite with simulated Supabase roles and auth.uid(). It omits the pgcrypto extension declaration because UUID generation is built in. It does not connect to an external database. Run the included db.mjs from the project root with @electric-sql/pglite installed in a separate adjacent test environment, keeping it out of application dependencies.
