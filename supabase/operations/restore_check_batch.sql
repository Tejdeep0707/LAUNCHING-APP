-- Manual rollback only. Stop scheduling and disable compaction first.
begin;
do $$
begin
 if (select enabled from internal.storage_policy for update) then
   raise exception 'Disable compaction before restoring';
 end if;
end $$;
with restored as (
 delete from internal.check_archive
 where batch in (select batch from internal.check_archive order by batch limit 10)
 returning *
)
insert into public.monitoring_checks(id,agency_id,website_id,status,status_code,response_time_ms,
 ssl_expires_at,error_message,checked_at)
select s.id,r.agency_id,r.website_id,case when s.ok then 'up' else 'down' end,
 s.code,s.ms,s.expiry,s.err,s.ts
from restored r cross join lateral unnest(r.ids,r.times,r.successes,r.codes,r.latencies,r.expiries,r.errors)
 s(id,ts,ok,code,ms,expiry,err);
commit;
