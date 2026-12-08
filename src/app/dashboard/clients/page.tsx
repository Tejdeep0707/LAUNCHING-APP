import Link from 'next/link';
import { Trash2, Users } from 'lucide-react';
import { createServerSupabaseClient } from '@/lib/supabase/server';
import { requireTenantContext } from '@/server/tenant';
import { deleteClientAction } from '@/features/clients/actions';
import { NewClientForm } from '@/features/clients/new-client-form';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import type { Client, Website } from '@/types/database';

const PAGE_SIZE = 10;

export default async function ClientsPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; sort?: string; page?: string }>;
}) {
  const sp = await searchParams;
  const query = (sp.q || '').trim();
  const sort = sp.sort === 'name' ? 'name' : 'created_at';
  const page = Math.max(1, Number(sp.page) || 1);

  const tenant = await requireTenantContext();
  const supabase = await createServerSupabaseClient();

  let clientQuery = supabase
    .from('clients')
    .select('*', { count: 'exact' })
    .eq('agency_id', tenant.agency.id);

  if (query) {
    clientQuery = clientQuery.or(
      `name.ilike.%${query}%,contact_name.ilike.%${query}%,contact_email.ilike.%${query}%`
    );
  }

  clientQuery = clientQuery
    .order(sort, { ascending: sort === 'name' })
    .range((page - 1) * PAGE_SIZE, page * PAGE_SIZE - 1);

  const [{ data: clients, count }, { data: websites }] = await Promise.all([
    clientQuery,
    supabase.from('websites').select('id, name, client_id').eq('agency_id', tenant.agency.id),
  ]);

  const clientList = (clients ?? []) as Client[];
  const websiteList = (websites ?? []) as Pick<Website, 'id' | 'name' | 'client_id'>[];
  const totalPages = Math.max(1, Math.ceil((count ?? 0) / PAGE_SIZE));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">Clients</h1>
        <p className="text-sm text-slate-500">
          Organize client contacts and link websites for monthly maintenance reports.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="lg:col-span-1">
          <NewClientForm />
        </div>

        <div className="space-y-4 lg:col-span-2">
          <form className="flex flex-wrap items-center gap-2" method="GET">
            <Input
              name="q"
              defaultValue={query}
              placeholder="Search clients by name or email..."
              className="flex-1 min-w-[200px]"
            />
            <select
              name="sort"
              defaultValue={sort}
              className="h-9 rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-700"
            >
              <option value="created_at">Newest first</option>
              <option value="name">Name (A–Z)</option>
            </select>
            <Button type="submit" variant="outline" size="sm">
              Filter
            </Button>
          </form>

          {clientList.length === 0 ? (
            <Card>
              <CardContent className="flex flex-col items-center justify-center py-12 text-center">
                <Users className="h-8 w-8 text-slate-400" />
                <p className="mt-3 text-sm font-medium text-slate-700">No clients found</p>
                <p className="mt-1 text-xs text-slate-500">
                  Add a client on the left to associate their websites and generate clean reports.
                </p>
              </CardContent>
            </Card>
          ) : (
            <Card className="overflow-hidden">
              <div className="divide-y divide-slate-100">
                {clientList.map((client) => {
                  const linkedSites = websiteList.filter((w) => w.client_id === client.id);
                  const delAction = deleteClientAction.bind(null, client.id);
                  return (
                    <div
                      key={client.id}
                      className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <p className="font-semibold text-slate-900">{client.name}</p>
                          <Badge variant="muted">{linkedSites.length} sites</Badge>
                        </div>
                        <p className="mt-0.5 text-xs text-slate-500">
                          {[client.contact_name, client.contact_email, client.contact_phone]
                            .filter(Boolean)
                            .join(' · ') || 'No contact info added'}
                        </p>
                      </div>
                      <form action={delAction}>
                        <Button type="submit" variant="ghost" size="sm" aria-label={`Delete ${client.name}`}>
                          <Trash2 className="h-4 w-4 text-rose-600" />
                        </Button>
                      </form>
                    </div>
                  );
                })}
              </div>
            </Card>
          )}

          {totalPages > 1 && (
            <div className="flex items-center justify-between text-xs text-slate-500">
              <span>
                Page {page} of {totalPages}
              </span>
              <div className="flex gap-2">
                {page > 1 && (
                  <Link href={`/dashboard/clients?q=${encodeURIComponent(query)}&sort=${sort}&page=${page - 1}`}>
                    <Button variant="outline" size="sm">Previous</Button>
                  </Link>
                )}
                {page < totalPages && (
                  <Link href={`/dashboard/clients?q=${encodeURIComponent(query)}&sort=${sort}&page=${page + 1}`}>
                    <Button variant="outline" size="sm">Next</Button>
                  </Link>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
