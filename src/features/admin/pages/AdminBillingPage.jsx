import { CreditCard, Receipt } from 'lucide-react';
import { useAdminBilling, useAdminDashboardMode } from '@/features/admin/hooks/useAdminData';
import {
  AdminEmptyState,
  AdminErrorState,
  AdminKpiCard,
  AdminPageHeader,
  AdminSection,
  AdminSkeletonCards,
  AdminStatusBadge,
  AdminTableShell,
} from '@/features/admin/components/AdminPrimitives';

const TITLE = 'Billing';
const SUB = 'Subscriptions, invoices, plans and failed payments.';

export default function AdminBillingPage() {
  const { data, isLoading, isError, refetch } = useAdminBilling();
  const { isProduction } = useAdminDashboardMode();

  if (isError) {
    return (
      <div>
        <AdminPageHeader title={TITLE} description={SUB} />
        <AdminErrorState title="Couldn't load billing" onRetry={() => refetch()} />
      </div>
    );
  }

  if (isLoading || !data) {
    return (
      <div>
        <AdminPageHeader title={TITLE} description={SUB} />
        <AdminSkeletonCards count={4} />
      </div>
    );
  }

  // Daisy: "not connected" now uses the same page header + empty card as every other admin page.
  if (data.available === false) return (
    <div>
      <AdminPageHeader title={TITLE} description={SUB} />
      <AdminEmptyState
        icon={CreditCard}
        title="Billing isn't connected yet"
        description="Revenue, subscribers and invoices will show here once a billing provider is linked."
      />
    </div>
  );

  const plans = data.plans || [];
  const invoices = data.invoices || [];

  return (
    <div className="space-y-6">
      <AdminPageHeader
        title={TITLE}
        description={isProduction ? 'Live billing. Demo invoices and plan subscribers are hidden.' : 'Demo billing for walkthroughs.'}
      />
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <AdminKpiCard label="MRR" value={`$${(data.mrr || 0).toLocaleString()}`} />
        <AdminKpiCard label="Failed payments" value={data.failedPayments || 0} tone={(data.failedPayments || 0) > 0 ? 'danger' : 'default'} />
        <AdminKpiCard label="Paid subscribers" value={plans.filter((p) => p.price > 0).reduce((s, p) => s + (p.subscribers || 0), 0)} />
        <AdminKpiCard label="Free users" value={plans.find((p) => p.id === 'free')?.subscribers || 0} />
      </div>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
        <AdminSection title="Plans">
          {plans.length === 0 ? (
            <AdminEmptyState compact icon={CreditCard} title={isProduction ? 'No live plans yet' : 'No plans'} />
          ) : (
            <ul className="divide-y divide-ds-divider">
              {plans.map((plan) => (
                <li key={plan.id} className="flex items-center justify-between gap-4 py-3 first:pt-0 last:pb-0">
                  <div>
                    <p className="text-[14px] font-semibold text-ds-text-1">{plan.name}</p>
                    <p className="text-[12px] text-ds-text-3">${plan.price}/mo</p>
                  </div>
                  <span className="num text-[14px] text-ds-text-2">{(plan.subscribers || 0).toLocaleString()} subscribers</span>
                </li>
              ))}
            </ul>
          )}
        </AdminSection>

        <AdminTableShell toolbar={<h2 className="text-[16px] font-semibold text-ds-text-1">Invoices</h2>}>
          <table className="w-full">
            <thead>
              <tr>
                <th className="px-4 text-left">Invoice</th>
                <th className="px-4 text-left">Company</th>
                <th className="px-4 text-right">Amount</th>
                <th className="px-4 text-left">Status</th>
                <th className="px-4 text-left">Date</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-ds-divider">
              {invoices.length === 0 && (
                <tr>
                  <td colSpan={5} className="p-4 sm:p-6">
                    <AdminEmptyState compact icon={Receipt} title={isProduction ? 'No live invoices yet' : 'No invoices'} />
                  </td>
                </tr>
              )}
              {invoices.map((invoice) => (
                <tr key={invoice.id}>
                  <td className="px-4 py-3 font-mono text-[12px] text-ds-text-2">{invoice.id}</td>
                  <td className="px-4 py-3 text-ds-text-1">{invoice.company}</td>
                  <td className="num px-4 py-3 text-right font-semibold">${invoice.amount}</td>
                  <td className="px-4 py-3"><AdminStatusBadge status={invoice.status} /></td>
                  <td className="px-4 py-3 text-[12px] text-ds-text-2">{invoice.date}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </AdminTableShell>
      </div>
    </div>
  );
}
