import Link from 'next/link';
import { Trash2 } from 'lucide-react';
import { createServerSupabaseClient } from '@/lib/supabase/server';
import { requireTenantContext } from '@/server/tenant';
import { removeTeamMemberAction } from '@/features/settings/actions';
import { AddMemberForm } from '@/features/settings/add-member-form';
import { SettingsForm } from '@/features/settings/settings-form';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';

export default async function SettingsPage() {
  const tenant = await requireTenantContext();
  const supabase = await createServerSupabaseClient();

  const { data: members } = await supabase
    .from('agency_members')
    .select('id, user_id, role, created_at')
    .eq('agency_id', tenant.agency.id)
    .order('created_at', { ascending: true });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">Settings</h1>
        <p className="text-sm text-slate-500">
          Manage agency branding, alert preferences, team access, and account security.
        </p>
      </div>

      <SettingsForm agency={tenant.agency} isOwner={tenant.role === 'owner'} />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Team Members ({members?.length ?? 0})</CardTitle>
            <CardDescription>
              Users with access to {tenant.agency.name}.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-2">
            {(members ?? []).map((m) => {
              const removeAction = removeTeamMemberAction.bind(null, m.id);
              const isSelf = m.user_id === tenant.user.id;
              return (
                <div
                  key={m.id}
                  className="flex items-center justify-between rounded-lg border border-slate-100 px-3 py-2 text-sm"
                >
                  <span className="truncate text-slate-700">
                    {isSelf ? tenant.user.email : m.user_id}
                  </span>
                  <div className="flex items-center gap-2">
                    <Badge variant={m.role === 'owner' ? 'default' : 'muted'}>{m.role}</Badge>
                    {tenant.role === 'owner' && !isSelf && (
                      <form action={removeAction}>
                        <Button type="submit" variant="ghost" size="sm" aria-label="Remove member">
                          <Trash2 className="h-3.5 w-3.5 text-rose-600" />
                        </Button>
                      </form>
                    )}
                  </div>
                </div>
              );
            })}
            {tenant.role === 'owner' && <AddMemberForm />}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Security & Custom Branding</CardTitle>
            <CardDescription>
              Password management and white-label readiness.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <p className="text-xs text-slate-600">
              Your agency name and logo URL are automatically embedded into generated PDF reports and public report pages. Custom report domains (`reports.youragency.com`) are planned for Stage 4.
            </p>
            <Link href="/forgot-password">
              <Button variant="outline" size="sm">
                Reset account password
              </Button>
            </Link>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
