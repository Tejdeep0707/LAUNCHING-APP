import { getPlanDefinition } from '@/lib/plans';
import { requireTenantContext } from '@/server/tenant';
import { NewWebsiteForm } from '@/features/websites/new-website-form';

export default async function NewWebsitePage() {
  const tenant = await requireTenantContext();
  const plan = getPlanDefinition(tenant.planId);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">New Website</h1>
        <p className="text-sm text-slate-500">
          Configure uptime and SSL monitoring for a client site.
        </p>
      </div>

      <NewWebsiteForm
        minIntervalMinutes={plan.minCheckIntervalMinutes}
        planName={plan.name}
      />
    </div>
  );
}
