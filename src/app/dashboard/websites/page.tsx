import Link from 'next/link';
import { Globe, Plus } from 'lucide-react';
import { createServerSupabaseClient } from '@/lib/supabase/server';
import { getPlanDefinition } from '@/lib/plans';
import { requireTenantContext } from '@/server/tenant';
import { daysUntil, formatRelativeTime } from '@/lib/utils';
import { SiteList } from '@/features/websites/site-list';
import { isOverdue } from '@/server/monitoring/incident-engine';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import type { Website } from '@/types/database';

export default async function WebsitesPage() {
  const tenant = await requireTenantContext();
  const plan = getPlanDefinition(tenant.planId);
  const supabase = await createServerSupabaseClient();

  const { data: websites, error } = await supabase
    .from('websites')
    .select('*')
    .eq('agency_id', tenant.agency.id)
    .order('created_at', { ascending: false });

  if (error) throw new Error('Could not load websites');
  const siteList = (websites ?? []) as Website[];

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Websites</h1>
          <p className="text-sm text-slate-500">
            {siteList.length} of {plan.maxWebsites} websites used on your {plan.name} plan.
          </p>
        </div>
        <Link href="/dashboard/websites/new">
          <Button>
            <Plus className="h-4 w-4" />
            Add Website
          </Button>
        </Link>
      </div>

      {siteList.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-14 text-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-indigo-50 text-indigo-600">
              <Globe className="h-6 w-6" />
            </div>
            <h2 className="mt-4 text-base font-semibold text-slate-900">No websites yet</h2>
            <p className="mt-1 max-w-sm text-sm text-slate-500">
              Add your first client website to track uptime, response latency, and SSL certificate
              expiry.
            </p>
            <Link href="/dashboard/websites/new" className="mt-5">
              <Button>Add your first website</Button>
            </Link>
          </CardContent>
        </Card>
      ) : (
        <SiteList
          sites={siteList.map((site) => {
            const days = daysUntil(site.ssl_expires_at);
            return {
              id: site.id,
              name: site.name,
              address: site.normalized_url,
              status: site.status,
              latency: site.last_response_time_ms,
              checked: formatRelativeTime(site.last_checked_at),
              days,
              warning: days !== null && days <= tenant.agency.alert_on_ssl_days,
              delayed: isOverdue(site),
            };
          })}
        />
      )}
    </div>
  );
}
