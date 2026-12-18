begin;
alter table public.agencies add column alert_on_ssl boolean not null default true;
alter table public.alerts add column last_attempt_at timestamptz,
 add column retry_requested_at timestamptz,
 drop constraint alerts_status_check,
 add constraint alerts_status_check check(status in ('pending','failed','sent','suppressed'));

-- Do not consume the certificate's deduplication key while muted.
create function internal.skip_muted_ssl() returns trigger language plpgsql set search_path='' as $$
begin
 if new.type='ssl_expiry' and exists(select from public.agencies where id=new.agency_id and not alert_on_ssl)
 then return null; end if;
 return new;
end $$;
create trigger skip_muted_ssl before insert on public.alerts
 for each row execute function internal.skip_muted_ssl();

create function internal.notification_current(n public.alerts) returns boolean
 language sql stable set search_path='' as $$
 select exists(
 select from public.agencies a join public.websites w on w.agency_id=a.id
 left join public.incidents i on i.id=n.incident_id and i.website_id=w.id and i.agency_id=a.id
 where a.id=n.agency_id and w.id=n.website_id and not w.is_paused
 and n.recipient_email=a.notification_email and nullif(trim(n.message),'') is not null
 and n.sent_at is null and n.provider_message_id is null
 and n.created_at>now()-interval '20 hours'
 and case n.type
 when 'downtime' then a.alert_on_down and i.status='open'
 when 'recovery' then a.alert_on_recovery and i.status='resolved'
   and not exists(select from public.incidents newer where newer.website_id=w.id
     and newer.id<>i.id and newer.started_at>=i.started_at)
 when 'ssl_expiry' then a.alert_on_ssl and w.ssl_expires_at<=now()+make_interval(days=>a.alert_on_ssl_days)
   and n.dedupe_key='ssl:'||w.id||':'||(w.ssl_expires_at at time zone 'UTC')::date
 else false end)
$$;
revoke all on function internal.notification_current(public.alerts),internal.skip_muted_ssl() from public;

create or replace function public.claim_notifications(batch_size int)
returns setof public.alerts language plpgsql security definer set search_path='' as $$
declare item public.alerts; claimed int:=0;
begin
 for item in select * from public.alerts where next_attempt<=now() and status in ('failed','pending')
   and (attempts<5 or (attempts=5 and retry_requested_at is not null))
   order by next_attempt,created_at limit 50 for update skip locked
 loop
   if not internal.notification_current(item) then
     update public.alerts set status='suppressed',next_attempt=null,
       last_error='Recipient, settings or site state changed, or alert expired.' where id=item.id;
     continue;
   end if;
   return query update public.alerts set attempts=attempts+1,last_attempt_at=now(),
     next_attempt=case when attempts<4 then now()+make_interval(mins=>(2^attempts)::int) end,
     status=case when attempts>=4 then 'failed' else 'pending' end,
     last_error=null where id=item.id returning *;
   claimed:=claimed+1;
   exit when claimed>=least(10,greatest(1,batch_size));
 end loop;
end $$;

create function public.retry_alert(workspace uuid, notification uuid) returns boolean
 language plpgsql security definer set search_path='' as $$
begin
 if not internal.is_agency_owner(workspace) then return false; end if;
 update public.alerts n set retry_requested_at=now(),next_attempt=now(),status='pending',last_error=null
 where n.id=notification and n.agency_id=workspace and n.status='failed'
 and n.attempts=5 and n.next_attempt is null and n.retry_requested_at is null
 and n.last_attempt_at<=now()-interval '1 minute' and internal.notification_current(n);
 return found;
end $$;
revoke all on function public.retry_alert(uuid,uuid) from public,anon;
grant execute on function public.retry_alert(uuid,uuid) to authenticated;
commit;
