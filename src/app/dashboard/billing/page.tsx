import { requireTenantContext } from '@/server/tenant';
import { getActivePaymentProvider, resolveCheckoutMode } from '@/server/billing/provider';
import { cancelSubscriptionAction } from '@/features/billing/actions';
import { BillingPlansClient } from '@/features/billing/billing-plans-client';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';

export default async function BillingPage() {
  const tenant = await requireTenantContext();
  const provider = getActivePaymentProvider();
  const mode = resolveCheckoutMode(provider);
  const isLiveRazorpay = provider === 'razorpay' && mode === 'live_redirect';

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">Billing & Plans</h1>
        <p className="text-sm text-slate-500">
          Manage your SiteCare subscription, website limits, and UPI / Card billing.
        </p>
      </div>

      <BillingPlansClient
        currentPlan={tenant.planId}
        initialCurrency={tenant.subscription.currency}
        isLocalSimulator={mode === 'local_simulator'}
        provider={provider}
        isLiveRazorpay={isLiveRazorpay}
      />

      {tenant.planId !== 'free' && (
        <Card>
          <CardHeader>
            <CardTitle>Subscription Status</CardTitle>
            <CardDescription>
              Provider: {tenant.subscription.provider} · Status: {tenant.subscription.status}
              {tenant.subscription.cancel_at_period_end ? ' (Cancels at period end)' : ''}
            </CardDescription>
          </CardHeader>
          <CardContent>
            {!tenant.subscription.cancel_at_period_end && (
              <form action={cancelSubscriptionAction}>
                <Button type="submit" variant="outline" size="sm">
                  Cancel at period end
                </Button>
              </form>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
