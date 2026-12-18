begin;

-- The verified recipient signs in to review the invitation. Email links are not credentials.
create table public.workspace_invites (
 id uuid primary key default gen_random_uuid(),
 agency_id uuid not null references public.agencies on delete cascade,
 email text not null check (email=lower(trim(email)) and length(email) between 3 and 254),
 role text not null check(role in ('owner','member')),
 invited_by uuid not null references auth.users on delete cascade,
 created_at timestamptz not null default now(),
 expires_at timestamptz not null default now()+interval '7 days',
 unique(agency_id,email)
);
create index workspace_invite_lookup on public.workspace_invites(email,expires_at);
alter table public.workspace_invites enable row level security;
revoke all on public.workspace_invites from public,anon,authenticated;
grant select on public.workspace_invites to authenticated;
grant all on public.workspace_invites to service_role;
create policy invite_owner_list on public.workspace_invites for select to authenticated
 using(internal.is_agency_owner(agency_id));

-- Serialize changes per workspace, including owner removals.
revoke delete, update on public.agency_members from public,anon,authenticated;
create function internal.protect_owner() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if old.role='owner' and (tg_op='DELETE' or new.role<>'owner' or new.agency_id<>old.agency_id) then
  perform 1 from public.agencies where id=old.agency_id for update;
  if found and not exists(select 1 from public.agency_members
    where agency_id=old.agency_id and role='owner' and id<>old.id) then
    raise exception 'A workspace must retain an owner';
  end if;
  delete from public.workspace_invites where agency_id=old.agency_id and invited_by=old.user_id;
 end if;
 if tg_op='DELETE' then return old; end if;
 return new;
end $$;
create trigger protect_owner before delete or update of role,agency_id on public.agency_members
 for each row execute function internal.protect_owner();

create function internal.team_capacity(workspace uuid) returns int language sql stable security definer set search_path='' as $$
 select coalesce((select case plan when 'agency' then 10 when 'starter' then 2 else 1 end
 from public.subscriptions where agency_id=workspace and status in ('active','trialing')
 and (current_period_end is null or current_period_end>now())),1)
$$;
revoke all on function internal.team_capacity(uuid) from public,anon,authenticated;

create function public.invite_teammate(workspace uuid, address text, requested_role text)
returns uuid language plpgsql security definer set search_path='' as $$
declare invitation uuid;
begin
 perform 1 from public.agencies where id=workspace for update;
 if not internal.is_agency_owner(workspace) then raise exception 'Owner required'; end if;
 if (select count(*) from public.audit_logs where agency_id=workspace and action='invite.created'
   and created_at>now()-interval '24 hours')>=30 then raise exception 'Invitation limit reached'; end if;
 address:=lower(trim(address));
 if address !~ '^[^[:space:]@]+@[^[:space:]@]+[.][^[:space:]@]+$' then raise exception 'Invalid email'; end if;
 if exists(select 1 from auth.users u join public.agency_members m on m.user_id=u.id
   where m.agency_id=workspace and lower(u.email)=address) then raise exception 'Already a member'; end if;
 delete from public.workspace_invites where agency_id=workspace and expires_at<=now();
 if (select count(*) from public.agency_members where agency_id=workspace)
    +(select count(*) from public.workspace_invites where agency_id=workspace)>=internal.team_capacity(workspace)
    then raise exception 'Team limit reached'; end if;
 insert into public.workspace_invites(agency_id,email,role,invited_by)
 values(workspace,address,requested_role,auth.uid()) returning id into invitation;
 insert into public.audit_logs(agency_id,actor_user_id,action,entity_type,entity_id)
 values(workspace,auth.uid(),'invite.created','invite',invitation::text);
 return invitation;
end $$;

create function public.pending_workspace_invites()
returns table(id uuid, workspace_name text, role text, expires_at timestamptz)
language plpgsql stable security definer set search_path='' as $$
begin
 return query select i.id,a.name,i.role,i.expires_at
 from public.workspace_invites i join public.agencies a on a.id=i.agency_id
 join auth.users u on lower(u.email)=i.email
 where u.id=auth.uid() and u.email_confirmed_at is not null and i.expires_at>now();
end $$;

create function public.workspace_access(workspace uuid, operation text, item uuid default null)
returns uuid language plpgsql security definer set search_path='' as $$
declare actor uuid:=auth.uid(); invite public.workspace_invites; address text;
begin
 if actor is null then raise exception 'Sign in required'; end if;
 if operation in ('accept','decline') then
  select agency_id into workspace from public.workspace_invites where id=item;
 end if;
 perform 1 from public.agencies where id=workspace for update;
 if not found then raise exception 'Workspace unavailable'; end if;
 if operation in ('accept','decline') then
  select lower(email) into address from auth.users where id=actor and email_confirmed_at is not null;
  select * into invite from public.workspace_invites
   where id=item and agency_id=workspace and email=address and expires_at>now() for update;
  if not found then raise exception 'Invitation unavailable'; end if;
  if operation='accept' then
   if not exists(select 1 from public.agency_members where agency_id=workspace and user_id=invite.invited_by and role='owner')
    then raise exception 'Invitation unavailable'; end if;
   if (select count(*) from public.agency_members where agency_id=workspace)>=internal.team_capacity(workspace)
    then raise exception 'Team limit reached'; end if;
   insert into public.agency_members(agency_id,user_id,role) values(workspace,actor,invite.role);
  end if;
  delete from public.workspace_invites where id=item;
 elsif operation in ('remove','revoke') then
  if not internal.is_agency_owner(workspace) then raise exception 'Owner required'; end if;
  if operation='remove' then
   delete from public.agency_members where id=item and agency_id=workspace and user_id<>actor;
  else
   delete from public.workspace_invites where id=item and agency_id=workspace;
  end if;
  if not found then raise exception 'No matching record'; end if;
 elsif operation is distinct from 'switch' then raise exception 'Unknown operation';
 end if;
 if operation in ('switch','accept') then
  if not internal.is_agency_member(workspace) then raise exception 'Membership required'; end if;
  insert into public.profiles(id,email,default_agency_id)
   select actor,email,workspace from auth.users where id=actor
   on conflict(id) do update set default_agency_id=excluded.default_agency_id;
 end if;
 insert into public.audit_logs(agency_id,actor_user_id,action,entity_type,entity_id)
 values(workspace,actor,'workspace.'||operation,'workspace',coalesce(item,workspace)::text);
 return workspace;
end $$;
revoke all on function public.invite_teammate(uuid,text,text),public.pending_workspace_invites(),
 public.workspace_access(uuid,text,uuid) from public,anon;
grant execute on function public.invite_teammate(uuid,text,text),public.pending_workspace_invites(),
 public.workspace_access(uuid,text,uuid) to authenticated;
create function public.workspace_roster(workspace uuid)
returns table(id uuid,user_id uuid,role text,display_name text)
language plpgsql stable security definer set search_path='' as $$
begin
 if not internal.is_agency_member(workspace) then raise exception 'Membership required'; end if;
 return query select m.id,m.user_id,m.role,
 case when internal.is_agency_owner(workspace) or m.user_id=auth.uid() then u.email::text
 else coalesce(nullif(trim(p.full_name),''),'Team member') end
 from public.agency_members m join auth.users u on m.user_id=u.id
 left join public.profiles p on p.id=m.user_id
 where m.agency_id=workspace order by m.created_at;
end $$;
revoke all on function public.workspace_roster(uuid) from public,anon;
grant execute on function public.workspace_roster(uuid) to authenticated;
commit;
