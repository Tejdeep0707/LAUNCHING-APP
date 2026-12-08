-- =============================================================================
-- SiteCare Initial Schema & Row Level Security (RLS)
-- Multi-tenant agency isolation enforced at the database layer.
-- =============================================================================

create extension if not exists "pgcrypto";

-- -----------------------------------------------------------------------------
-- 1. Agencies & Membership
-- -----------------------------------------------------------------------------
create table if not exists public.agencies (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(trim(name)) between 2 and 120),
  slug text not null unique check (slug ~ '^[a-z0-9-]+$'),
  logo_url text,
  timezone text not null default 'UTC',
  notification_email text,
  alert_on_down boolean not null default true,
  alert_on_recovery boolean not null default true,
  alert_on_ssl_days integer not null default 14 check (alert_on_ssl_days between 1 and 90),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null,
  full_name text,
  default_agency_id uuid references public.agencies(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.agency_members (
  id uuid primary key default gen_random_uuid(),
  agency_id uuid not null references public.agencies(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null check (role in ('owner', 'member')),
  created_at timestamptz not null default now(),
  unique (agency_id, user_id)
);

create index if not exists idx_agency_members_user_id on public.agency_members(user_id);
create index if not exists idx_agency_members_agency_id on public.agency_members(agency_id);

-- -----------------------------------------------------------------------------
-- 2. Subscriptions (Middle-class-friendly tiers + provider abstraction)
-- -----------------------------------------------------------------------------
create table if not exists public.subscriptions (
  id uuid primary key default gen_random_uuid(),
  agency_id uuid not null unique references public.agencies(id) on delete cascade,
  provider text not null default 'local_dev' check (provider in ('local_dev', 'razorpay', 'dodo', 'lemon_squeezy', 'stripe')),
  provider_customer_id text,
  provider_subscription_id text,
  plan text not null default 'free' check (plan in ('free', 'starter', 'agency')),
  status text not null default 'active' check (status in ('active', 'trialing', 'past_due', 'canceled')),
  currency text not null default 'USD' check (currency in ('USD', 'INR')),
  current_period_end timestamptz,
  cancel_at_period_end boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- -----------------------------------------------------------------------------
-- 3. Clients
-- -----------------------------------------------------------------------------
create table if not exists public.clients (
  id uuid primary key default gen_random_uuid(),
  agency_id uuid not null references public.agencies(id) on delete cascade,
  name text not null check (char_length(trim(name)) between 1 and 120),
  contact_name text,
  contact_email text,
  contact_phone text,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_clients_agency_id on public.clients(agency_id);

-- -----------------------------------------------------------------------------
-- 4. Websites
-- -----------------------------------------------------------------------------
create table if not exists public.websites (
  id uuid primary key default gen_random_uuid(),
  agency_id uuid not null references public.agencies(id) on delete cascade,
  client_id uuid references public.clients(id) on delete set null,
  name text not null check (char_length(trim(name)) between 1 and 120),
  url text not null,
  normalized_url text not null,
  status text not null default 'pending' check (status in ('up', 'down', 'paused', 'pending')),
  check_interval_minutes integer not null default 5 check (check_interval_minutes in (1, 5, 10, 15, 30, 60)),
  failure_threshold integer not null default 2 check (failure_threshold between 1 and 10),
  consecutive_failures integer not null default 0 check (consecutive_failures >= 0),
  last_checked_at timestamptz,
  last_status_code integer,
  last_response_time_ms integer,
  ssl_expires_at timestamptz,
  ssl_issuer text,
  is_paused boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (agency_id, normalized_url)
);

create index if not exists idx_websites_agency_id on public.websites(agency_id);
create index if not exists idx_websites_due_check on public.websites(is_paused, last_checked_at);

-- -----------------------------------------------------------------------------
-- 5. Monitoring Checks (History with retention support)
-- -----------------------------------------------------------------------------
create table if not exists public.monitoring_checks (
  id uuid primary key default gen_random_uuid(),
  agency_id uuid not null references public.agencies(id) on delete cascade,
  website_id uuid not null references public.websites(id) on delete cascade,
  status text not null check (status in ('up', 'down')),
  status_code integer,
  response_time_ms integer,
  ssl_expires_at timestamptz,
  error_message text,
  checked_at timestamptz not null default now()
);

create index if not exists idx_monitoring_checks_website_time
  on public.monitoring_checks(website_id, checked_at desc);
create index if not exists idx_monitoring_checks_agency_time
  on public.monitoring_checks(agency_id, checked_at desc);

-- -----------------------------------------------------------------------------
-- 6. Incidents
-- -----------------------------------------------------------------------------
create table if not exists public.incidents (
  id uuid primary key default gen_random_uuid(),
  agency_id uuid not null references public.agencies(id) on delete cascade,
  website_id uuid not null references public.websites(id) on delete cascade,
  status text not null default 'open' check (status in ('open', 'resolved')),
  started_at timestamptz not null default now(),
  resolved_at timestamptz,
  duration_seconds integer,
  cause text,
  created_at timestamptz not null default now()
);

create index if not exists idx_incidents_website_status on public.incidents(website_id, status);
create index if not exists idx_incidents_agency_started on public.incidents(agency_id, started_at desc);

-- Ensure at most one open incident per website to prevent duplicates
create unique index if not exists idx_incidents_one_open_per_website
  on public.incidents(website_id)
  where status = 'open';

-- -----------------------------------------------------------------------------
-- 7. Alerts (Queued & deduplicated notifications)
-- -----------------------------------------------------------------------------
create table if not exists public.alerts (
  id uuid primary key default gen_random_uuid(),
  agency_id uuid not null references public.agencies(id) on delete cascade,
  website_id uuid not null references public.websites(id) on delete cascade,
  incident_id uuid references public.incidents(id) on delete set null,
  type text not null check (type in ('downtime', 'recovery', 'ssl_expiry')),
  recipient_email text not null,
  status text not null default 'pending' check (status in ('pending', 'sent', 'failed')),
  attempts integer not null default 0,
  last_error text,
  dedupe_key text not null unique,
  provider_message_id text,
  sent_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists idx_alerts_status_created on public.alerts(status, created_at);
create index if not exists idx_alerts_agency_created on public.alerts(agency_id, created_at desc);

-- -----------------------------------------------------------------------------
-- 8. Maintenance Tasks
-- -----------------------------------------------------------------------------
create table if not exists public.maintenance_tasks (
  id uuid primary key default gen_random_uuid(),
  agency_id uuid not null references public.agencies(id) on delete cascade,
  website_id uuid not null references public.websites(id) on delete cascade,
  title text not null check (char_length(trim(title)) between 1 and 160),
  description text,
  due_date date,
  status text not null default 'todo' check (status in ('todo', 'in_progress', 'completed')),
  completed_at timestamptz,
  work_notes text,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_tasks_agency_status on public.maintenance_tasks(agency_id, status);
create index if not exists idx_tasks_website on public.maintenance_tasks(website_id);

-- -----------------------------------------------------------------------------
-- 9. Reports (Monthly PDF & revocable public tokens)
-- -----------------------------------------------------------------------------
create table if not exists public.reports (
  id uuid primary key default gen_random_uuid(),
  agency_id uuid not null references public.agencies(id) on delete cascade,
  client_id uuid references public.clients(id) on delete set null,
  website_id uuid references public.websites(id) on delete set null,
  title text not null,
  period_start timestamptz not null,
  period_end timestamptz not null,
  public_token text not null unique,
  is_public_revoked boolean not null default false,
  summary_json jsonb not null default '{}'::jsonb,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);

create index if not exists idx_reports_agency_created on public.reports(agency_id, created_at desc);
create index if not exists idx_reports_public_token on public.reports(public_token);

-- -----------------------------------------------------------------------------
-- 10. Audit Logs
-- -----------------------------------------------------------------------------
create table if not exists public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  agency_id uuid not null references public.agencies(id) on delete cascade,
  actor_user_id uuid references auth.users(id) on delete set null,
  action text not null,
  entity_type text not null,
  entity_id text,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists idx_audit_logs_agency_created on public.audit_logs(agency_id, created_at desc);

-- -----------------------------------------------------------------------------
-- Helper Functions for RLS & Maintenance
-- -----------------------------------------------------------------------------
create or replace function public.is_agency_member(p_agency_id uuid)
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
      and user_id = auth.uid()
  );
$$;

create or replace function public.is_agency_owner(p_agency_id uuid)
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
      and user_id = auth.uid()
      and role = 'owner'
  );
$$;

-- Retention cleanup for monitoring_checks (default: 90 days)
create or replace function public.cleanup_old_monitoring_checks(retention_days integer default 90)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  deleted_count integer;
begin
  delete from public.monitoring_checks
  where checked_at < now() - make_interval(days => retention_days);
  get diagnostics deleted_count = row_count;
  return deleted_count;
end;
$$;

-- Updated_at trigger
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger trg_agencies_updated_at before update on public.agencies
  for each row execute function public.set_updated_at();
create trigger trg_profiles_updated_at before update on public.profiles
  for each row execute function public.set_updated_at();
create trigger trg_subscriptions_updated_at before update on public.subscriptions
  for each row execute function public.set_updated_at();
create trigger trg_clients_updated_at before update on public.clients
  for each row execute function public.set_updated_at();
create trigger trg_websites_updated_at before update on public.websites
  for each row execute function public.set_updated_at();
create trigger trg_tasks_updated_at before update on public.maintenance_tasks
  for each row execute function public.set_updated_at();

-- -----------------------------------------------------------------------------
-- Row Level Security (RLS) Policies
-- -----------------------------------------------------------------------------
alter table public.agencies enable row level security;
alter table public.profiles enable row level security;
alter table public.agency_members enable row level security;
alter table public.subscriptions enable row level security;
alter table public.clients enable row level security;
alter table public.websites enable row level security;
alter table public.monitoring_checks enable row level security;
alter table public.incidents enable row level security;
alter table public.alerts enable row level security;
alter table public.maintenance_tasks enable row level security;
alter table public.reports enable row level security;
alter table public.audit_logs enable row level security;

-- Profiles: users can view and update only their own profile
create policy "profiles_select_own" on public.profiles
  for select using (id = auth.uid());
create policy "profiles_insert_own" on public.profiles
  for insert with check (id = auth.uid());
create policy "profiles_update_own" on public.profiles
  for update using (id = auth.uid()) with check (id = auth.uid());

-- Agencies: members can read; owners can update; authenticated users can create during onboarding
create policy "agencies_select_member" on public.agencies
  for select using (public.is_agency_member(id));
create policy "agencies_insert_auth" on public.agencies
  for insert with check (auth.uid() is not null);
create policy "agencies_update_owner" on public.agencies
  for update using (public.is_agency_owner(id)) with check (public.is_agency_owner(id));

-- Agency Members: members can read roster; owners can manage; user can insert self as owner when creating agency
create policy "agency_members_select_member" on public.agency_members
  for select using (public.is_agency_member(agency_id));
create policy "agency_members_insert_owner" on public.agency_members
  for insert with check (
    public.is_agency_owner(agency_id)
    or (
      user_id = auth.uid()
      and role = 'owner'
      and not exists (select 1 from public.agency_members m where m.agency_id = agency_members.agency_id)
    )
  );
create policy "agency_members_delete_owner" on public.agency_members
  for delete using (public.is_agency_owner(agency_id));

-- Subscriptions: members can read; server/service-role updates via billing webhooks
create policy "subscriptions_select_member" on public.subscriptions
  for select using (public.is_agency_member(agency_id));

-- Clients: full CRUD for agency members
create policy "clients_all_member" on public.clients
  for all using (public.is_agency_member(agency_id))
  with check (public.is_agency_member(agency_id));

-- Websites: full CRUD for agency members
create policy "websites_all_member" on public.websites
  for all using (public.is_agency_member(agency_id))
  with check (public.is_agency_member(agency_id));

-- Monitoring Checks: members can read; worker writes via service role
create policy "checks_select_member" on public.monitoring_checks
  for select using (public.is_agency_member(agency_id));

-- Incidents: members can read; worker writes via service role
create policy "incidents_select_member" on public.incidents
  for select using (public.is_agency_member(agency_id));

-- Alerts: members can read; worker writes via service role
create policy "alerts_select_member" on public.alerts
  for select using (public.is_agency_member(agency_id));

-- Maintenance Tasks: full CRUD for agency members
create policy "tasks_all_member" on public.maintenance_tasks
  for all using (public.is_agency_member(agency_id))
  with check (public.is_agency_member(agency_id));

-- Reports: full CRUD for agency members (public access goes through service-role server query with token validation)
create policy "reports_all_member" on public.reports
  for all using (public.is_agency_member(agency_id))
  with check (public.is_agency_member(agency_id));

-- Audit Logs: members can read; server inserts
create policy "audit_logs_select_member" on public.audit_logs
  for select using (public.is_agency_member(agency_id));
create policy "audit_logs_insert_member" on public.audit_logs
  for insert with check (public.is_agency_member(agency_id));
