import { signOutOthers } from '@/features/auth/actions';
import Link from 'next/link';
import { Trash2 } from 'lucide-react';
import { createServerSupabaseClient } from '@/lib/supabase/server';
import { requireTenantContext } from '@/server/tenant';
import { workspaceAction } from '@/features/auth/workspaces';
import { AddMemberForm } from '@/features/settings/add-member-form';
import { SettingsForm } from '@/features/settings/settings-form';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';

export default async function SettingsPage({
  searchParams,
}: {
  searchParams: Promise<{ sessions?: string }>;
}) {
  const { sessions } = await searchParams;
  const tenant = await requireTenantContext();
  const supabase = await createServerSupabaseClient();

  const roster = await supabase.rpc('workspace_roster', { workspace: tenant.agency.id });
  if (roster.error) throw new Error('Team list unavailable');
  const members = roster.data as Array<{
    id: string;
    user_id: string;
    role: string;
    display_name: string;
  }>;

  const invites =
    tenant.role === 'owner'
      ? await supabase
          .from('workspace_invites')
          .select('id,email,role,expires_at')
          .eq('agency_id', tenant.agency.id)
          .gt('expires_at', new Date().toISOString())
      : null;
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">Settings</h1>
        <p className="text-sm text-slate-500">
          Manage agency branding, alert preferences, team access, and account security.
        </p>
      </div>

      <SettingsForm
        canBrand={tenant.planId === 'agency'}
        agency={tenant.agency}
        isOwner={tenant.role === 'owner'}
      />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Team Members ({members?.length ?? 0})</CardTitle>
            <CardDescription>Users with access to {tenant.agency.name}.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-2">
            {(members ?? []).map((m) => {
              const isSelf = m.user_id === tenant.user.id;
              return (
                <div
                  key={m.id}
                  className="flex items-center justify-between rounded-lg border border-slate-100 px-3 py-2 text-sm"
                >
                  <span className="truncate text-slate-700">
                    {isSelf ? tenant.user.email : m.display_name}
                  </span>
                  <div className="flex items-center gap-2">
                    <Badge variant={m.role === 'owner' ? 'default' : 'muted'}>{m.role}</Badge>
                    {tenant.role === 'owner' && !isSelf && (
                      <details className="relative">
                        <summary
                          className="list-none rounded-lg p-2 text-rose-600 hover:bg-rose-50"
                          aria-label="Remove member"
                        >
                          <Trash2 size={16} />
                        </summary>
                        <form
                          action={workspaceAction}
                          className="absolute right-0 z-10 w-52 space-y-2 rounded-lg border border-slate-200 bg-white p-3 shadow-lg"
                        >
                          <p className="break-all text-xs">Remove access for {m.display_name}?</p>
                          <input name="operation" type="hidden" value="remove" />
                          <input type="hidden" name="item" value={m.id} />
                          <Button type="submit" variant="destructive" size="sm">
                            Confirm removal
                          </Button>
                        </form>
                      </details>
                    )}
                  </div>
                </div>
              );
            })}
            {invites?.error && <p>Could not load invitations.</p>}
            {invites?.data?.map((i) => (
              <form
                key={i.id}
                action={workspaceAction}
                className="flex items-center justify-between gap-3 rounded-lg bg-indigo-50 p-3 text-xs"
              >
                <input type="hidden" name="item" value={i.id} />
                <div className="break-all">
                  {i.email}
                  <br />
                  Pending · {i.role} · expires {i.expires_at.slice(0, 10)} UTC
                </div>
                <Button name="operation" value="revoke" type="submit" variant="outline" size="sm">
                  Revoke
                </Button>
              </form>
            ))}
            {tenant.role === 'owner' && <AddMemberForm workspace={tenant.agency.id} />}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Security & Custom Branding</CardTitle>
            <CardDescription>Password management and white-label readiness.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <p className="text-xs text-slate-600">
              Newly generated reports use your agency name. Agency plans can include an uploaded
              logo. Existing reports keep their original branding.
            </p>
            <Link href="/forgot-password" className="cta quiet">
              Reset account password
            </Link>
            <form action={signOutOthers}>
              <Button type="submit" variant="outline">
                Sign out other devices
              </Button>
            </form>
            {sessions && (
              <p role="status" className="text-sm">
                {sessions === 'closed'
                  ? 'Other sessions revoked. Existing access tokens expire on their normal schedule.'
                  : 'Could not revoke sessions. Try again.'}
              </p>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
