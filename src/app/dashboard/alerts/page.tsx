import { createServerSupabaseClient } from '@/lib/supabase/server';
import { requireTenantContext } from '@/server/tenant';
import { formatRelativeTime } from '@/lib/utils';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import type { Alert } from '@/types/database';

export default async function AlertsPage() {
  const tenant = await requireTenantContext();
  const supabase = await createServerSupabaseClient();

  const { data: alerts } = await supabase
    .from('alerts')
    .select('*')
    .eq('agency_id', tenant.agency.id)
    .order('created_at', { ascending: false })
    .limit(50);

  const alertList = (alerts ?? []) as Alert[];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">Alerts</h1>
        <p className="text-sm text-slate-500">
          Deduplicated downtime, recovery, and SSL expiration notifications sent via Resend.
        </p>
      </div>

      {alertList.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center">
            <p className="text-sm font-medium text-slate-700">No alerts triggered yet</p>
            <p className="mt-1 text-xs text-slate-500">
              Alerts appear here with delivery confirmation when a site goes down, recovers, or has an expiring SSL certificate.
            </p>
          </CardContent>
        </Card>
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs font-medium uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-3">Type</th>
                  <th className="px-4 py-3">Recipient</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Details</th>
                  <th className="px-4 py-3">Time</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {alertList.map((alert) => (
                  <tr key={alert.id}>
                    <td className="px-4 py-3 font-medium capitalize text-slate-900">
                      {alert.type.replace('_', ' ')}
                    </td>
                    <td className="px-4 py-3 text-slate-600">{alert.recipient_email}</td>
                    <td className="px-4 py-3">
                      <Badge
                        variant={
                          alert.status === 'sent'
                            ? 'success'
                            : alert.status === 'failed'
                              ? 'danger'
                              : 'warning'
                        }
                      >
                        {alert.status}
                      </Badge>
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-500">
                      {alert.provider_message_id
                        ? `ID: ${alert.provider_message_id}`
                        : alert.last_error ?? 'Queued'}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-500">
                      {formatRelativeTime(alert.created_at)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}
    </div>
  );
}
