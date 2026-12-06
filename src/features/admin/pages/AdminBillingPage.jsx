import { useAdminBilling, useAdminDashboardMode } from '@/features/admin/hooks/useAdminData';
import {
  AdminEmptyState,
  AdminKpiCard,
  AdminPageHeader,
  AdminSkeletonCards,
  AdminStatusBadge,
  AdminTableShell,
} from '@/features/admin/components/AdminPrimitives';

export default function AdminBillingPage() {
  const { data, isLoading } = useAdminBilling();
  const { isProduction } = useAdminDashboardMode();

  if (isLoading || !data) {
    return (
      <div>
        <AdminPageHeader title="Billing" description="Subscriptions, invoices, plans, and failed payments." />
        <AdminSkeletonCards count={4} />
      </div>
    );
  }

  if (data.available === false) return (
    <div className="rounded-xl border border-border bg-card p-6">
      <h1 className="text-xl font-bold">Billing</h1>
      <p className="mt-2 text-sm text-muted-foreground">Live billing data is not connected. Revenue, subscribers, and invoices are unavailable.</p>
    </div>
  );

  const plans = data.plans || [];
  const invoices = data.invoices || [];

  return (
    <div>
      <AdminPageHeader
        title="Billing"
        description={
          isProduction
            ? 'Production — no mock invoices or plan subscribers. Live billing will appear when connected.'
            : 'Demo billing for walkthroughs.'
        }
      />
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-5">
        <AdminKpiCard label="MRR" value={`$${(data.mrr || 0).toLocaleString()}`} tone="success" />
        <AdminKpiCard label="Failed payments" value={data.failedPayments || 0} tone="danger" />
        <AdminKpiCard label="Paid plans" value={plans.filter((p) => p.price > 0).reduce((s, p) => s + (p.subscribers || 0), 0)} />
        <AdminKpiCard label="Free users" value={plans.find((p) => p.id === 'free')?.subscribers || 0} />
      </div>

      <div className="grid lg:grid-cols-2 gap-4 mb-4">
        <section className="rounded-xl border border-border/60 bg-card p-4">
          <h2 className="text-sm font-bold mb-3">Plans</h2>
          {plans.length === 0 ? (
            <AdminEmptyState title={isProduction ? 'No live plans yet' : 'No plans'} />
          ) : (
            <div className="space-y-2">
              {plans.map((plan) => (
                <div key={plan.id} className="flex items-center justify-between rounded-lg border border-border/50 px-3 py-2 text-sm">
                  <div>
                    <p className="font-semibold">{plan.name}</p>
                    <p className="text-[11px] text-muted-foreground">${plan.price}/mo</p>
                  </div>
                  <span className="tabular-nums text-muted-foreground">{(plan.subscribers || 0).toLocaleString()} subs</span>
                </div>
              ))}
            </div>
          )}
        </section>

        <AdminTableShell>
          <table className="w-full text-sm">
            <thead className="bg-secondary/40 text-[10px] uppercase tracking-wider text-muted-foreground">
              <tr>
                <th className="text-left px-4 py-3">Invoice</th>
                <th className="text-left px-4 py-3">Company</th>
                <th className="text-left px-4 py-3">Amount</th>
                <th className="text-left px-4 py-3">Status</th>
                <th className="text-left px-4 py-3">Date</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/40">
              {invoices.length === 0 && (
                <tr>
                  <td colSpan={5} className="p-6">
                    <AdminEmptyState title={isProduction ? 'No live invoices yet' : 'No invoices'} />
                  </td>
                </tr>
              )}
              {invoices.map((invoice) => (
                <tr key={invoice.id} className="hover:bg-secondary/20">
                  <td className="px-4 py-3 font-mono text-xs">{invoice.id}</td>
                  <td className="px-4 py-3">{invoice.company}</td>
                  <td className="px-4 py-3 tabular-nums">${invoice.amount}</td>
                  <td className="px-4 py-3"><AdminStatusBadge status={invoice.status} /></td>
                  <td className="px-4 py-3 text-xs text-muted-foreground">{invoice.date}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </AdminTableShell>
      </div>
    </div>
  );
}