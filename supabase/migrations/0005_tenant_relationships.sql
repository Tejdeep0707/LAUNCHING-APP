begin;
-- Only a different owner can remove a membership through the Data API.
alter policy agency_members_delete_owner on public.agency_members
  using (internal.is_agency_owner(agency_id) and user_id <> auth.uid());

-- Existing single-column FKs keep their cascade / set-null behavior.
-- NOT VALID avoids scanning the full monitoring history during deployment.
alter table public.clients add constraint clients_tenant_key unique(agency_id,id);
alter table public.websites add constraint websites_tenant_key unique(agency_id,id);
alter table public.incidents add constraint incidents_tenant_key unique(agency_id,id);
alter table public.websites add constraint websites_client_tenant
  foreign key(agency_id,client_id) references public.clients(agency_id,id) not valid;
alter table public.reports add constraint reports_client_tenant
  foreign key(agency_id,client_id) references public.clients(agency_id,id) not valid;
alter table public.alerts add constraint alerts_incident_tenant
  foreign key(agency_id,incident_id) references public.incidents(agency_id,id) not valid;
do $$
declare relation_name text;
begin
  foreach relation_name in array array['monitoring_checks','incidents','alerts','maintenance_tasks','reports']
  loop
    execute format('alter table public.%I add constraint %I foreign key (agency_id,website_id) references public.websites(agency_id,id) not valid',
      relation_name, relation_name || '_website_tenant');
  end loop;
end $$;
commit;
