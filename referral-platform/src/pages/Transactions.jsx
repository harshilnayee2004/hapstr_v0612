import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { dataApi } from '@/lib/dataApi';
import { AppShell } from '@/components/layout/AppShell';
import { Badge, LoadingSpinner } from '@/components/ui/card';
import { formatCurrency } from '@/lib/utils';

export default function Transactions() {
  const [transactions, setTransactions] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    dataApi.listTransactions().then(setTransactions).finally(() => setLoading(false));
  }, []);

  const statusVariant = (s) => {
    if (s === 'closed') return 'success';
    if (s === 'under_contract') return 'amber';
    return 'default';
  };

  const verifyVariant = (s) => {
    if (s === 'verified') return 'success';
    if (s === 'pending_verification') return 'amber';
    return 'default';
  };

  return (
    <AppShell>
      <div className="max-w-6xl mx-auto space-y-6">
        <div>
          <h1 className="font-display text-2xl font-bold text-ink">Transactions</h1>
          <p className="text-sm text-ink/60 mt-1">Track deals from lead to closing</p>
        </div>

        {loading ? <LoadingSpinner /> : (
          <div className="bg-paper rounded-xl border border-ink/8 overflow-hidden">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-ink/8 bg-soft/50">
                  <th className="text-left p-4 font-medium text-ink/60">Property</th>
                  <th className="text-left p-4 font-medium text-ink/60 hidden md:table-cell">Price</th>
                  <th className="text-left p-4 font-medium text-ink/60">Status</th>
                  <th className="text-left p-4 font-medium text-ink/60">Verification</th>
                  <th className="text-right p-4 font-medium text-ink/60">Referral Fee</th>
                </tr>
              </thead>
              <tbody>
                {transactions.map((t) => (
                  <tr key={t.id} className="border-b border-ink/5 hover:bg-soft/30">
                    <td className="p-4">
                      <p className="font-medium text-ink truncate max-w-xs">{t.property_address}</p>
                      <Link to={`/app/referrals/${t.referral_id}`} className="text-xs text-teal hover:underline">View referral</Link>
                    </td>
                    <td className="p-4 text-ink/70 hidden md:table-cell">{t.purchase_price ? formatCurrency(t.purchase_price) : '—'}</td>
                    <td className="p-4"><Badge variant={statusVariant(t.status)} className="capitalize">{t.status?.replace('_', ' ')}</Badge></td>
                    <td className="p-4"><Badge variant={verifyVariant(t.verification_status)} className="capitalize">{t.verification_status?.replace('_', ' ')}</Badge></td>
                    <td className="p-4 text-right font-medium">{formatCurrency(t.referral_fee)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </AppShell>
  );
}
