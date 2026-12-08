-- Move SECURITY DEFINER RLS helpers out of exposed public schema into private internal schema
create schema if not exists internal;
revoke all on schema internal from public;
grant usage on schema internal to authenticated;

create or replace function internal.is_agency_member(p_agency_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.agency_members
    where agency_id = p_agency_id
      and user_id = (select auth.uid())
  );
$$;

create or replace function internal.is_agency_owner(p_agency_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.agency_members
    where agency_id = p_agency_id
      and user_id = (select auth.uid())
      and role = 'owner'
  );
$$;

revoke execute on function internal.is_agency_member(uuid) from public, anon;
revoke execute on function internal.is_agency_owner(uuid) from public, anon;
grant execute on function internal.is_agency_member(uuid) to authenticated;
grant execute on function internal.is_agency_owner(uuid) to authenticated;

-- Update policies to use internal.*
drop policy if exists "agencies_select_member" on public.agencies;
create policy "agencies_select_member" on public.agencies
  for select to authenticated using (internal.is_agency_member(id));

drop policy if exists "agencies_update_owner" on public.agencies;
create policy "agencies_update_owner" on public.agencies
  for update to authenticated using (internal.is_agency_owner(id)) with check (internal.is_agency_owner(id));

drop policy if exists "agency_members_select_member" on public.agency_members;
create policy "agency_members_select_member" on public.agency_members
  for select to authenticated using (internal.is_agency_member(agency_id));

drop policy if exists "agency_members_insert_owner" on public.agency_members;
create policy "agency_members_insert_owner" on public.agency_members
  for insert to authenticated with check (
    internal.is_agency_owner(agency_id)
    or (
      user_id = (select auth.uid())
      and role = 'owner'
      and not exists (select 1 from public.agency_members m where m.agency_id = agency_members.agency_id)
    )
  );

drop policy if exists "agency_members_delete_owner" on public.agency_members;
create policy "agency_members_delete_owner" on public.agency_members
  for delete to authenticated using (internal.is_agency_owner(agency_id));

drop policy if exists "subscriptions_select_member" on public.subscriptions;
create policy "subscriptions_select_member" on public.subscriptions
  for select to authenticated using (internal.is_agency_member(agency_id));

drop policy if exists "clients_all_member" on public.clients;
create policy "clients_all_member" on public.clients
  for all to authenticated using (internal.is_agency_member(agency_id))
  with check (internal.is_agency_member(agency_id));

drop policy if exists "websites_all_member" on public.websites;
create policy "websites_all_member" on public.websites
  for all to authenticated using (internal.is_agency_member(agency_id))
  with check (internal.is_agency_member(agency_id));

drop policy if exists "checks_select_member" on public.monitoring_checks;
create policy "checks_select_member" on public.monitoring_checks
  for select to authenticated using (internal.is_agency_member(agency_id));

drop policy if exists "incidents_select_member" on public.incidents;
create policy "incidents_select_member" on public.incidents
  for select to authenticated using (internal.is_agency_member(agency_id));

drop policy if exists "alerts_select_member" on public.alerts;
create policy "alerts_select_member" on public.alerts
  for select to authenticated using (internal.is_agency_member(agency_id));

drop policy if exists "tasks_all_member" on public.maintenance_tasks;
create policy "tasks_all_member" on public.maintenance_tasks
  for all to authenticated using (internal.is_agency_member(agency_id))
  with check (internal.is_agency_member(agency_id));

drop policy if exists "reports_all_member" on public.reports;
create policy "reports_all_member" on public.reports
  for all to authenticated using (internal.is_agency_member(agency_id))
  with check (internal.is_agency_member(agency_id));

drop policy if exists "audit_logs_select_member" on public.audit_logs;
create policy "audit_logs_select_member" on public.audit_logs
  for select to authenticated using (internal.is_agency_member(agency_id));

drop policy if exists "audit_logs_insert_member" on public.audit_logs;
create policy "audit_logs_insert_member" on public.audit_logs
  for insert to authenticated with check (internal.is_agency_member(agency_id));

-- Remove exposed public functions
drop function if exists public.is_agency_member(uuid);
drop function if exists public.is_agency_owner(uuid);
