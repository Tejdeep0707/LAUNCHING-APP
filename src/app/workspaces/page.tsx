import Link from 'next/link';
import { redirect } from 'next/navigation';
import { Building2, Mail } from 'lucide-react';
import { createServerSupabaseClient } from '@/lib/supabase/server';
import { isSupabaseConfigured } from '@/lib/env';
import { workspaceAction } from '@/features/auth/workspaces';
import { logoutAction } from '@/features/auth/actions';
import { Button } from '@/components/ui/button';

interface Invite {
  id: string;
  workspace_name: string;
  role: string;
  expires_at: string;
}
export const dynamic = 'force-dynamic';

export default async function Workspaces({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  if (!isSupabaseConfigured()) redirect('/login');
  const db = await createServerSupabaseClient();
  const {
    data: { user },
  } = await db.auth.getUser();
  if (!user)
    return (
      <main className="auth-screen grid min-h-screen place-items-center p-6">
        <div className="max-w-md rounded-2xl bg-white p-8 shadow-sm">
          <Mail className="text-indigo-600" />
          <h1 className="my-4 text-2xl font-bold">Review your invitations</h1>
          <p>
            Sign in or register using the email address your agency invited. Verify that address
            before joining.
          </p>
          <div className="mt-5 flex flex-wrap gap-4">
            <Link href="/login" className="cta">
              Sign in
            </Link>
            <Link className="cta quiet" href="/signup">
              Create account
            </Link>
          </div>
        </div>
      </main>
    );
  const [agencies, invites] = await Promise.all([
    db.from('agencies').select('id,name').order('name'),
    db.rpc('pending_workspace_invites'),
  ]);
  const pending: Invite[] = invites.data ?? [];
  return (
    <main className="auth-screen min-h-screen px-4 py-12">
      <div className="mx-auto max-w-xl space-y-5">
        <Building2 className="text-indigo-600" size={32} />
        <h1 className="text-3xl font-extrabold tracking-tight">Your workspaces</h1>
        <p className="break-all text-sm text-slate-600">Signed in as {user.email}</p>
        {(await searchParams).error && (
          <p role="alert" className="text-rose-700">
            That action is unavailable. Check membership, invitation expiry and available seats.
          </p>
        )}
        <section className="rounded-2xl border border-slate-200 bg-white p-6">
          <h2 className="mb-3 font-bold">Invitations</h2>
          {invites.error ? (
            <p>Could not load invitations.</p>
          ) : (
            !pending.length && (
              <p className="text-sm text-slate-500">
                {user.email_confirmed_at
                  ? 'No pending invitations.'
                  : 'Verify your email to see invitations.'}
              </p>
            )
          )}
          {pending.map((i) => (
            <form
              key={i.id}
              action={workspaceAction}
              className="space-y-3 border-t border-slate-100 py-4"
            >
              <input type="hidden" name="item" value={i.id} />
              <p className="break-words font-semibold">
                {i.workspace_name} · {i.role}
              </p>
              <p className="text-sm">
                Expires {new Date(i.expires_at).toISOString().slice(0, 16).replace('T', ' ')} UTC
              </p>
              <div className="flex flex-wrap gap-2">
                <Button name="operation" value="accept" type="submit">
                  Join workspace
                </Button>
                <Button name="operation" value="decline" type="submit" variant="outline">
                  Decline
                </Button>
              </div>
            </form>
          ))}
        </section>
        <section className="rounded-2xl border border-slate-200 bg-white p-6">
          <h2 className="mb-2 font-bold">Memberships</h2>
          <p className="mb-4 text-xs text-slate-600">
            Switching changes your default workspace across devices. Reload other tabs before
            editing.
          </p>
          {agencies.error ? (
            <p>Could not load workspaces.</p>
          ) : (
            agencies.data?.map((a) => (
              <form
                key={a.id}
                action={workspaceAction}
                className="flex items-center justify-between gap-3 border-t border-slate-100 py-3"
              >
                <input name="item" type="hidden" value={a.id} />
                <span className="break-all">{a.name}</span>
                <Button type="submit" name="operation" value="switch" variant="outline">
                  Open
                </Button>
              </form>
            ))
          )}
          {!agencies.error && !agencies.data?.length && (
            <Link className="cta" href="/onboarding">
              Create a workspace
            </Link>
          )}
        </section>
        <form action={logoutAction}>
          <Button type="submit" variant="ghost">
            Sign out
          </Button>
        </form>
      </div>
    </main>
  );
}
