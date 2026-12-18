-- Run as the database operator. Physical sizes include indexes and TOAST.
select enabled,raw_days,last_run,last_moved,total_moved,
 pg_total_relation_size('public.monitoring_checks') as raw_bytes,
 pg_total_relation_size('internal.check_archive') as archive_bytes,
 (select min(checked_at) from public.monitoring_checks) as oldest_raw,
 (select min(day_utc) from internal.check_archive) as oldest_archive
from internal.storage_policy;
