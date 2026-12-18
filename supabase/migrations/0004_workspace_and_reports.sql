begin;
-- Workspace creation and membership insertion are handled by trusted server actions.
drop policy if exists agency_members_insert_owner on public.agency_members;
drop policy if exists agencies_insert_auth on public.agencies;
revoke insert on public.agencies, public.agency_members from public, anon, authenticated;
revoke execute on function public.cleanup_old_monitoring_checks(integer) from public, anon, authenticated;
grant execute on function public.cleanup_old_monitoring_checks(integer) to service_role;

create function public.create_sitecare_workspace(
  p_user uuid, p_email text, p_name text, p_slug text, p_timezone text,
  p_notify text, p_currency text, p_full_name text
) returns uuid language plpgsql security invoker set search_path = '' as $$
declare workspace uuid;
begin
  perform pg_advisory_xact_lock(hashtextextended(p_user::text, 0));
  select m.agency_id into workspace from public.agency_members m
    where m.user_id=p_user order by m.created_at limit 1;
  if workspace is null then
    insert into public.agencies(name,slug,timezone,notification_email)
      values(p_name,p_slug,p_timezone,p_notify) returning id into workspace;
    insert into public.agency_members(agency_id,user_id,role) values(workspace,p_user,'owner');
    insert into public.subscriptions(agency_id,currency) values(workspace,p_currency);
    insert into public.audit_logs(agency_id,actor_user_id,action,entity_type,entity_id,metadata)
      values(workspace,p_user,'agency.created','agency',workspace::text,jsonb_build_object('currency',p_currency));
  end if;
  insert into public.profiles(id,email,full_name,default_agency_id)
    values(p_user,p_email,p_full_name,workspace)
    on conflict(id) do update set default_agency_id=excluded.default_agency_id, email=excluded.email;
  return workspace;
end $$;
revoke all on function public.create_sitecare_workspace(uuid,text,text,text,text,text,text,text) from public,anon,authenticated;
grant execute on function public.create_sitecare_workspace(uuid,text,text,text,text,text,text,text) to service_role;

-- One result per report, irrespective of the Data API row cap. Caller RLS applies.
create function public.sitecare_check_stats(p_agency uuid,p_sites uuid[],p_start timestamptz,p_end timestamptz)
returns jsonb language sql stable security invoker set search_path = '' as $$
  select jsonb_build_object(
    'totalChecks',count(*),
    'uptimePercentage',round(100.0*count(*) filter(where status='up')/nullif(count(*),0),2),
    'avgResponseTimeMs',round(avg(response_time_ms)),
    'p95ResponseTimeMs',percentile_disc(0.95) within group(order by response_time_ms)
  ) from public.monitoring_checks
  where agency_id=p_agency and website_id=any(p_sites) and checked_at>=p_start and checked_at<p_end
$$;
revoke all on function public.sitecare_check_stats(uuid,uuid[],timestamptz,timestamptz) from public,anon;
grant execute on function public.sitecare_check_stats(uuid,uuid[],timestamptz,timestamptz) to authenticated;
commit;
