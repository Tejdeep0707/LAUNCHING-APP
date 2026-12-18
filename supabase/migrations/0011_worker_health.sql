begin;
-- One row per scheduled job. Never store requests, customer data or job payloads.
create table public.worker_heartbeats (
  job text primary key check (job in ('run','reports','storage')),
  last_success timestamptz not null default now()
);
alter table public.worker_heartbeats enable row level security;
revoke all on public.worker_heartbeats from public,anon,authenticated;
grant select,insert,update on public.worker_heartbeats to service_role;
commit;
