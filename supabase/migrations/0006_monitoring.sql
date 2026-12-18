begin;
create table internal.check_queue (
 site uuid primary key references public.websites(id) on delete cascade,
 due timestamptz not null default now(), token uuid, lease_until timestamptz
);
create index check_queue_due on internal.check_queue(due,site);
create function internal.schedule_site() returns trigger language plpgsql security definer
set search_path='' as $$
begin
 if new.is_paused then
   delete from internal.check_queue where site=new.id;
 else
   insert into internal.check_queue(site) values(new.id)
   on conflict(site) do update set due=now(), token=null, lease_until=null;
 end if;
 return new;
end $$;
create trigger queue_site after insert or update of is_paused,normalized_url,check_interval_minutes
 on public.websites for each row execute function internal.schedule_site();
insert into internal.check_queue(site,due)
select id,coalesce(last_checked_at + make_interval(mins=>check_interval_minutes),now())
from public.websites where not is_paused;

alter table public.alerts add column next_attempt timestamptz, add column message text;
create index alert_ready on public.alerts(next_attempt) where next_attempt is not null;
create table public.monitor_health (
 id boolean primary key default true check(id), started_at timestamptz,
 finished_at timestamptz, last_success timestamptz, summary jsonb
);
alter table public.monitor_health enable row level security;
revoke all on public.monitor_health from public,anon,authenticated;
grant all on public.monitor_health to service_role;

create function public.claim_checks(batch_size int, target uuid default null)
returns table(site_id uuid, claim uuid, address text)
language sql security definer set search_path='' as $$
 with ready as (
  select q.site from internal.check_queue q join public.websites w on w.id=q.site
  where not w.is_paused and (q.lease_until is null or q.lease_until<=now())
    and ((target is null and q.due<=now()) or
      (q.site=target and (w.last_checked_at is null or w.last_checked_at<=now()-interval '30 seconds')))
  order by q.due,q.site limit least(16,greatest(1,batch_size)) for update of q skip locked
 ), claimed as (
   update internal.check_queue q set token=gen_random_uuid(),lease_until=now()+interval '45 seconds'
   from ready r where q.site=r.site returning q.site,q.token
 )
 select c.site,c.token,w.normalized_url from claimed c join public.websites w on w.id=c.site
$$;

-- Publish the observation, incident transition, notifications and next due time together.
create function public.finish_check(p_site uuid,p_token uuid,result jsonb)
returns text language plpgsql security definer set search_path='' as $$
declare
 w public.websites; a public.agencies; q internal.check_queue;
 good boolean:=result->>'status'='up';
 expiry timestamptz:=(result->>'sslExpiresAt')::timestamptz;
 failures int; state text; event text:='none'; incident uuid; duration int;
begin
 select * into strict w from public.websites where id=p_site for update;
 select * into q from internal.check_queue where site=p_site for update;
 if not found or w.is_paused or q.token is null or q.token is distinct from p_token
    or q.lease_until<=clock_timestamp() then raise exception 'Expired check'; end if;
 select * into strict a from public.agencies where id=w.agency_id;
 failures:=case when good then 0 else w.consecutive_failures+1 end;
 state:=case when good then 'up' when failures>=w.failure_threshold or w.status='down'
   then 'down' else 'up' end;
 insert into public.monitoring_checks(agency_id,website_id,status,status_code,response_time_ms,ssl_expires_at,error_message)
 values(w.agency_id,p_site,result->>'status',(result->>'statusCode')::int,
 (result->>'responseTimeMs')::int,expiry,result->>'errorMessage');
 update public.websites set status=state,consecutive_failures=failures,last_checked_at=now(),
 last_status_code=(result->>'statusCode')::int,last_response_time_ms=(result->>'responseTimeMs')::int,
 ssl_expires_at=coalesce(expiry,w.ssl_expires_at),ssl_issuer=coalesce(result->>'sslIssuer',w.ssl_issuer)
 where id=p_site;

 if state='down' then
   insert into public.incidents(agency_id,website_id,cause)
   values(w.agency_id,p_site,coalesce(result->>'errorMessage','Website check failed'))
   on conflict(website_id) where status='open' do nothing returning id into incident;
   if found then event:='downtime'; end if;
 elsif good then
   update public.incidents set status='resolved',resolved_at=now(),
    duration_seconds=greatest(0,floor(extract(epoch from now()-started_at))::int)
    where website_id=p_site and status='open' returning id,duration_seconds into incident,duration;
   if found then event:='recovery'; end if;
 end if;
 if a.notification_email is not null then
   if (event='downtime' and a.alert_on_down) or (event='recovery' and a.alert_on_recovery) then
     insert into public.alerts(agency_id,website_id,incident_id,type,recipient_email,dedupe_key,next_attempt,message)
     values(a.id,p_site,incident,event,a.notification_email,event||':'||incident,now(),
       w.name||' ('||w.normalized_url||') '||case when event='downtime' then
       'failed '||failures||' consecutive checks. '||coalesce(result->>'errorMessage','')
       else 'recovered after '||duration||' seconds.' end) on conflict(dedupe_key) do nothing;
   end if;
   expiry:=coalesce(expiry,w.ssl_expires_at);
   if expiry<=now()+make_interval(days=>a.alert_on_ssl_days) then
     insert into public.alerts(agency_id,website_id,type,recipient_email,dedupe_key,next_attempt,message)
     values(a.id,p_site,'ssl_expiry',a.notification_email,'ssl:'||p_site||':'||(expiry at time zone 'UTC')::date,
       now(),w.name||' certificate expiry (UTC) '||(expiry at time zone 'UTC')::date)
     on conflict(dedupe_key) do nothing;
   end if;
 end if;
 -- Anchor to the scheduled slot, skipping missed slots rather than replaying them.
 update internal.check_queue set token=null,lease_until=null,
 due=date_trunc('minute',now())
     +make_interval(mins=>w.check_interval_minutes) where site=p_site;
 return event;
end $$;

create function public.claim_notifications(batch_size int)
returns setof public.alerts language sql security definer set search_path='' as $$
 with ready as (
   select id from public.alerts where next_attempt<=now() and status<>'sent' and attempts<5
   order by next_attempt,created_at limit least(10,greatest(1,batch_size)) for update skip locked
 )
 update public.alerts a set attempts=attempts+1,
   next_attempt=case when attempts<4 then now()+make_interval(mins=>(2^attempts)::int) end,
   status=case when attempts=4 then 'failed' else 'pending' end
 from ready where a.id=ready.id returning a.*
$$;
revoke all on function public.claim_checks(int,uuid),public.finish_check(uuid,uuid,jsonb),
 public.claim_notifications(int) from public,anon,authenticated;
grant execute on function public.claim_checks(int,uuid),public.finish_check(uuid,uuid,jsonb),
 public.claim_notifications(int) to service_role;
create function public.overdue_checks() returns integer language sql stable security definer
set search_path='' as $$
  select count(*)::int from internal.check_queue where due < now()-interval '1 minute'
$$;
revoke all on function public.overdue_checks() from public,anon,authenticated;
grant execute on function public.overdue_checks() to service_role;
commit;
