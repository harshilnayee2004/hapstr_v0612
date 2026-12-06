import { useEffect, useState } from 'react';
import { useAuth } from '@/context/AuthContext';
import { dataApi } from '@/lib/dataApi';
import { addPaymentMethod, removePaymentMethod } from '@/services/stripeMock';
import { AppShell } from '@/components/layout/AppShell';
import { Card, CardContent, Badge, LoadingSpinner } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { formatCurrency, formatDate } from '@/lib/utils';
import { CreditCard, CheckCircle } from 'lucide-react';

export default function Payments() {
  const { agent, updateAgent } = useAuth();
  const [fees, setFees] = useState([]);
  const [payments, setPayments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [adding, setAdding] = useState(false);

  useEffect(() => {
    Promise.all([dataApi.listFees(), dataApi.listPayments()]).then(([f, p]) => {
      setFees(f);
      setPayments(p);
    }).finally(() => setLoading(false));
  }, []);

  const handleAddPayment = async () => {
    setAdding(true);
    const pm = await addPaymentMethod();
    await updateAgent(agent.id, pm);
    setAdding(false);
  };

  const handleRemovePayment = async () => {
    const pm = await removePaymentMethod();
    await updateAgent(agent.id, pm);
  };

  const totalPaid = payments.filter((p) => p.status === 'succeeded').reduce((s, p) => s + p.amount, 0);
  const pending = fees.filter((f) => f.payment_status === 'payable').reduce((s, f) => s + f.referral_fee, 0);

  return (
    <AppShell>
      <div className="max-w-5xl mx-auto space-y-6">
        <div>
          <h1 className="font-display text-2xl font-bold text-ink">Payments</h1>
          <p className="text-sm text-ink/60 mt-1">Pay only when you close. You are not paying for a lead.</p>
        </div>

        <div className="grid sm:grid-cols-2 gap-4">
          <Card className="p-5"><p className="text-sm text-ink/60">Total Paid</p><p className="font-display text-2xl font-bold text-teal mt-1">{formatCurrency(totalPaid)}</p></Card>
          <Card className="p-5"><p className="text-sm text-ink/60">Pending Fees</p><p className="font-display text-2xl font-bold text-amber mt-1">{formatCurrency(pending)}</p></Card>
        </div>

        {/* Payment Method */}
        <Card>
          <CardContent className="pt-5">
            <h3 className="font-display font-semibold mb-4 flex items-center gap-2"><CreditCard className="h-5 w-5" /> Payment Method</h3>
            {agent?.payment_method_status === 'active' ? (
              <div className="flex items-center justify-between p-4 bg-teal/5 rounded-lg">
                <div className="flex items-center gap-3">
                  <CheckCircle className="h-5 w-5 text-teal" />
                  <div>
                    <p className="font-medium capitalize">{agent.payment_method_brand} •••• {agent.payment_method_last4}</p>
                    <p className="text-xs text-ink/50">Expires {agent.payment_method_exp}</p>
                  </div>
                </div>
                <Button variant="outline" size="sm" onClick={handleRemovePayment}>Remove</Button>
              </div>
            ) : (
              <div className="text-center py-6">
                <p className="text-sm text-ink/60 mb-4">Add a payment method to accept referrals</p>
                <Button variant="teal" onClick={handleAddPayment} disabled={adding}>
                  {adding ? 'Adding...' : 'Add Payment Method (Mock)'}
                </Button>
              </div>
            )}
          </CardContent>
        </Card>

        {loading ? <LoadingSpinner /> : (
          <>
            <div>
              <h3 className="font-display font-semibold mb-3">Referral Fees</h3>
              <div className="bg-paper rounded-xl border border-ink/8 overflow-hidden">
                <table className="w-full text-sm">
                  <thead><tr className="border-b border-ink/8 bg-soft/50">
                    <th className="text-left p-4 font-medium text-ink/60">Referral</th>
                    <th className="text-left p-4 font-medium text-ink/60">Amount</th>
                    <th className="text-left p-4 font-medium text-ink/60">Status</th>
                    <th className="text-left p-4 font-medium text-ink/60">Due</th>
                  </tr></thead>
                  <tbody>
                    {fees.map((f) => (
                      <tr key={f.id} className="border-b border-ink/5">
                        <td className="p-4 font-mono text-xs">{f.referral_id}</td>
                        <td className="p-4 font-medium">{formatCurrency(f.referral_fee)}</td>
                        <td className="p-4"><Badge variant={f.payment_status === 'paid' ? 'success' : 'amber'} className="capitalize">{f.payment_status}</Badge></td>
                        <td className="p-4 text-ink/60">{formatDate(f.due_date)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div>
              <h3 className="font-display font-semibold mb-3">Payment History</h3>
              {payments.length === 0 ? <p className="text-sm text-ink/40">No payments yet</p> : (
                <div className="space-y-2">
                  {payments.map((p) => (
                    <div key={p.id} className="flex items-center justify-between p-4 bg-paper rounded-lg border border-ink/8">
                      <div>
                        <p className="font-medium">{formatCurrency(p.amount)}</p>
                        <p className="text-xs text-ink/40 font-mono">{p.stripe_payment_intent_id}</p>
                      </div>
                      <Badge variant={p.status === 'succeeded' ? 'success' : 'default'} className="capitalize">{p.status}</Badge>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </>
        )}
      </div>
    </AppShell>
  );
}
