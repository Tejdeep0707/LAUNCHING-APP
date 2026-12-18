import { getPlanDefinition } from '@/lib/plans';
import { requireTenantContext } from '@/server/tenant';
import { DashboardShell } from '@/components/layout/dashboard-shell';

export const dynamic = 'force-dynamic';

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const tenant = await requireTenantContext();
  const plan = getPlanDefinition(tenant.planId);

  return (
    <DashboardShell
      agencyName={tenant.agency.name}
      planName={plan.name}
      userEmail={tenant.user.email}
    >
      {children}
    </DashboardShell>
  );
}
