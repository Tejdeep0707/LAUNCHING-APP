begin;
-- The existing stats RPC reads archived observations as the invoker.
grant usage on schema internal to service_role;
grant select on internal.check_archive to service_role;
grant execute on function public.sitecare_check_stats(uuid,uuid[],timestamptz,timestamptz) to service_role;

create table public.report_schedules(
 id uuid primary key default gen_random_uuid(),
 agency_id uuid not null, client_id uuid not null unique,
 foreign key(agency_id,client_id) references public.clients(agency_id,id) on delete cascade,
 recipient text not null, approved_by uuid references auth.users(id) on delete cascade,
 site_ids uuid[] not null check(cardinality(site_ids)>0),
 due_at timestamptz not null default ((date_trunc('month',now() at time zone 'UTC') + interval '1 month 8 hours') at time zone 'UTC'),
 retry_at timestamptz, claim uuid, attempts int not null default 0,
 state text not null default 'scheduled' check(state in ('scheduled','sending','retry','failed','sent')),
 attachment text, provider_id text, sent_at timestamptz, first_attempt timestamptz
);
alter table public.report_schedules enable row level security;
revoke all on public.report_schedules from public,anon,authenticated;
grant all on public.report_schedules to service_role;
grant select(client_id,agency_id,recipient,due_at,state,sent_at) on public.report_schedules to authenticated;
create policy schedule_owner_read on public.report_schedules for select to authenticated using(internal.is_agency_owner(agency_id));
create index report_schedules_due on public.report_schedules(due_at) where state<>'failed';

create function public.claim_monthly_report() returns setof public.report_schedules
language plpgsql security invoker set search_path='' as $$
begin
 update public.report_schedules set state='failed',attachment=null,claim=null
 where state in ('sending','retry') and retry_at<=now()
 and (attempts>=4 or first_attempt<now()-interval '20 hours');
 return query
 with ready as (
   select id from public.report_schedules where state<>'failed' and due_at<=now()
   and (retry_at is null or retry_at<=now()) order by due_at,id limit 1 for update skip locked
 )
 update public.report_schedules s set state='sending',claim=gen_random_uuid(),attempts=attempts+1,
 first_attempt=coalesce(first_attempt,now()),retry_at=now()+interval '10 minutes'
 from ready where s.id=ready.id returning s.*;
end $$;

-- An owner approves an exact site set and address. Reassignment requires fresh consent.
create function public.report_delivery_allowed(job uuid, token uuid) returns boolean
language sql stable security invoker set search_path='' as $$
 select exists(
 select 1 from public.report_schedules s
 join public.clients c on c.id=s.client_id and c.agency_id=s.agency_id
 join public.agency_members m on m.agency_id=s.agency_id and m.user_id=s.approved_by and m.role='owner'
 join public.subscriptions b on b.agency_id=s.agency_id
 where s.id=job and s.claim=token and s.retry_at>now() and s.state='sending'
 and s.recipient=c.contact_email and b.plan in ('starter','agency') and b.status in ('active','trialing')
 and (b.current_period_end is null or b.current_period_end>now())
 and s.site_ids=array(select w.id from public.websites w where w.agency_id=s.agency_id and w.client_id=s.client_id order by w.id)
 );
$$;

create function public.save_monthly_report(job uuid,token uuid,report_title text, snapshot jsonb, pdf text)
returns void language plpgsql security invoker set search_path='' as $$
declare s public.report_schedules;
begin
 select * into strict s from public.report_schedules where id=job for update;
 if not public.report_delivery_allowed(job,token) or s.attachment is not null then raise exception 'Approval expired'; end if;
 insert into public.reports(agency_id,client_id,title,period_start,period_end,public_token,is_public_revoked,summary_json,created_by)
 values(s.agency_id,s.client_id,report_title,(snapshot->>'periodStart')::timestamptz,(snapshot->>'periodEnd')::timestamptz,
 replace(gen_random_uuid()::text,'-','')||replace(gen_random_uuid()::text,'-',''),true,snapshot,s.approved_by);
 update public.report_schedules set attachment=pdf where id=job;
end $$;
revoke all on function public.claim_monthly_report(),public.report_delivery_allowed(uuid,uuid),
 public.save_monthly_report(uuid,uuid,text,jsonb,text) from public,anon,authenticated;
grant execute on function public.claim_monthly_report(),public.report_delivery_allowed(uuid,uuid),
 public.save_monthly_report(uuid,uuid,text,jsonb,text) to service_role;
commit;
