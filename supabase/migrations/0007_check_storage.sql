begin;
-- Immutable batches. Late arrivals or a split day form additional batches.
create table internal.check_archive (
  batch bigint generated always as identity primary key,
  agency_id uuid not null,
  website_id uuid not null,
  day_utc date not null,
  ids uuid[] not null,
  times timestamptz[] not null,
  successes boolean[] not null,
  codes integer[] not null,
  latencies integer[] not null,
  expiries timestamptz[] not null,
  errors text[] not null,
  foreign key(agency_id,website_id) references public.websites(agency_id,id) on delete cascade
);
create index archive_site_day on internal.check_archive(agency_id,website_id,day_utc);
alter table internal.check_archive enable row level security;
revoke all on internal.check_archive from public, anon, authenticated;
grant select on internal.check_archive to authenticated;
create policy read_agency_archive on internal.check_archive for select to authenticated
 using (internal.is_agency_member(agency_id));

-- Only the operator can enable compaction. History is never aged out here.
create table internal.storage_policy (
 singleton boolean primary key default true check(singleton),
 enabled boolean not null default false,
 raw_days integer not null default 14 check(raw_days between 7 and 3650),
 last_run timestamptz, last_moved integer, total_moved bigint not null default 0
);
insert into internal.storage_policy default values;
revoke all on internal.storage_policy from public, anon, authenticated;

create function public.compact_checks(batch_limit integer default 10000)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
 policy internal.storage_policy;
 cutoff timestamptz;
 moved integer;
begin
 select * into policy from internal.storage_policy for update skip locked;
 if not found then return '{"state":"busy"}'::jsonb; end if;
 if not policy.enabled then return '{"state":"disabled"}'::jsonb; end if;
 cutoff:=date_trunc('day',now(),'UTC')-make_interval(hours=>24*policy.raw_days);

 -- Both probes use the existing website/time index. Keep ties at the boundary.
 with candidates as materialized (
   select older.id from public.websites w
   cross join lateral (
     select checked_at from public.monitoring_checks where website_id=w.id
     order by checked_at desc offset 29 limit 1
   ) recent
   cross join lateral (
     select id from public.monitoring_checks
     where website_id=w.id and checked_at<least(cutoff,recent.checked_at)
     order by checked_at limit 10000 for update skip locked
   ) older
   limit greatest(1,least(batch_limit,10000))
 ), packed as (
   delete from public.monitoring_checks m using candidates c where m.id=c.id returning m.*
 ), saved as (
   insert into internal.check_archive(agency_id,website_id,day_utc,ids,times,successes,codes,latencies,expiries,errors)
   select agency_id,website_id,(checked_at at time zone 'UTC')::date,
    array_agg(id order by checked_at,id),array_agg(checked_at order by checked_at,id),
    array_agg(status='up' order by checked_at,id),array_agg(status_code order by checked_at,id),
    array_agg(response_time_ms order by checked_at,id),array_agg(ssl_expires_at order by checked_at,id),
    array_agg(error_message order by checked_at,id)
   from packed group by 1,2,3 returning cardinality(ids) as n
 ) select coalesce(sum(n),0) into moved from saved;
 update internal.storage_policy set last_run=now(),last_moved=moved,total_moved=total_moved+moved;
 return jsonb_build_object('state','complete','moved',moved);
end $$;
revoke all on function public.compact_checks(integer) from public,anon,authenticated;
grant execute on function public.compact_checks(integer) to service_role;
-- Retire the previous unbounded delete path, including for scheduled privileged callers.
create or replace function public.cleanup_old_monitoring_checks(retention_days integer default 90)
returns integer language plpgsql security invoker set search_path='' as $$
begin
 raise exception 'Legacy cleanup retired. Use compact_checks and internal.storage_policy.';
end $$;

-- Keep the report API unchanged. Both sides of this UNION share one MVCC snapshot.
create or replace function public.sitecare_check_stats(p_agency uuid,p_sites uuid[],p_start timestamptz,p_end timestamptz)
returns jsonb language sql stable security invoker set search_path='' as $$
 with samples as (
   select status='up' as ok,response_time_ms as ms from public.monitoring_checks
    where agency_id=p_agency and website_id=any(p_sites) and checked_at>=p_start and checked_at<p_end
   union all
   select s.ok,s.ms from internal.check_archive a
    cross join lateral unnest(a.times,a.successes,a.latencies) s(ts,ok,ms)
    where a.agency_id=p_agency and a.website_id=any(p_sites)
    and a.day_utc between (p_start at time zone 'UTC')::date and (p_end at time zone 'UTC')::date
    and s.ts>=p_start and s.ts<p_end
 )
 select jsonb_build_object(
   'totalChecks',count(*),
   'uptimePercentage',round(100.0*count(*) filter(where ok)/nullif(count(*),0),2),
   'avgResponseTimeMs',round(avg(ms)),
   'p95ResponseTimeMs',percentile_disc(0.95) within group(order by ms)
 ) from samples
$$;
commit;
