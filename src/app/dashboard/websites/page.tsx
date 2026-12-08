import Link from 'next/link';
import { Globe, Plus } from 'lucide-react';
import { createServerSupabaseClient } from '@/lib/supabase/server';
import { getPlanDefinition } from '@/lib/plans';
import { requireTenantContext } from '@/server/tenant';
import { daysUntil, formatRelativeTime } from '@/lib/utils';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import type { Website } from '@/types/database';

export default async function WebsitesPage() {
  const tenant = await requireTenantContext();
  const plan = getPlanDefinition(tenant.planId);
  const supabase = await createServerSupabaseClient();

  const { data: websites } = await supabase
    .from('websites')
    .select('*')
    .eq('agency_id', tenant.agency.id)
    .order('created_at', { ascending: false });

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
              Add your first client website to track uptime, response latency, and SSL certificate expiry.
            </p>
            <Link href="/dashboard/websites/new" className="mt-5">
              <Button>Add your first website</Button>
            </Link>
          </CardContent>
        </Card>
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs font-medium uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-3">Website</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Response</th>
                  <th className="px-4 py-3">SSL Expiry</th>
                  <th className="px-4 py-3">Last Checked</th>
                  <th className="px-4 py-3 text-right">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {siteList.map((site) => {
                  const sslDays = daysUntil(site.ssl_expires_at);
                  return (
                    <tr key={site.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3">
                        <Link
                          href={`/dashboard/websites/${site.id}`}
                          className="font-medium text-slate-900 hover:text-indigo-600"
                        >
                          {site.name}
                        </Link>
                        <p className="text-xs text-slate-500 truncate max-w-xs">
                          {site.normalized_url}
                        </p>
                      </td>
                      <td className="px-4 py-3">
                        <Badge
                          variant={
                            site.status === 'up'
                              ? 'success'
                              : site.status === 'down'
                                ? 'danger'
                                : 'muted'
                          }
                        >
                          {site.status.toUpperCase()}
                        </Badge>
                      </td>
                      <td className="px-4 py-3 text-slate-600">
                        {site.last_response_time_ms !== null
                          ? `${site.last_response_time_ms} ms`
                          : '—'}
                      </td>
                      <td className="px-4 py-3">
                        {sslDays === null ? (
                          <span className="text-slate-400">—</span>
                        ) : sslDays <= tenant.agency.alert_on_ssl_days ? (
                          <Badge variant="warning">{sslDays}d left</Badge>
                        ) : (
                          <span className="text-slate-600">{sslDays}d left</span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-500">
                        {formatRelativeTime(site.last_checked_at)}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <Link
                          href={`/dashboard/websites/${site.id}`}
                          className="text-xs font-medium text-indigo-600 hover:underline"
                        >
                          Inspect
                        </Link>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Card>
      )}
    </div>
  );
}
