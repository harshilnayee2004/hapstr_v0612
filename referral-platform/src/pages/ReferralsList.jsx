import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { dataApi } from '@/lib/dataApi';
import { AppShell } from '@/components/layout/AppShell';
import { Badge, LoadingSpinner } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { formatCurrency, STATUS_LABELS } from '@/lib/utils';
import { Plus, Search } from 'lucide-react';
import { Input } from '@/components/ui/input';

export default function ReferralsList() {
  const [referrals, setReferrals] = useState([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    dataApi.listReferrals().then(setReferrals).finally(() => setLoading(false));
  }, []);

  const filtered = referrals.filter((r) => {
    const q = search.toLowerCase();
    return !q || [r.referral_number, r.city, r.state, r.client_name, r.address].some((f) => f?.toLowerCase().includes(q));
  });

  return (
    <AppShell>
      <div className="max-w-6xl mx-auto space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="font-display text-2xl font-bold text-ink">Referrals</h1>
            <p className="text-sm text-ink/60">{referrals.length} total referrals</p>
          </div>
          <Link to="/app/referrals/new"><Button variant="teal" className="gap-2"><Plus className="h-4 w-4" /> New Referral</Button></Link>
        </div>

        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-ink/30" />
          <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search referrals..." className="pl-10" />
        </div>

        {loading ? <LoadingSpinner /> : (
          <div className="bg-paper rounded-xl border border-ink/8 overflow-hidden">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-ink/8 bg-soft/50">
                  <th className="text-left p-4 font-medium text-ink/60">Referral</th>
                  <th className="text-left p-4 font-medium text-ink/60 hidden md:table-cell">Location</th>
                  <th className="text-left p-4 font-medium text-ink/60 hidden lg:table-cell">Type</th>
                  <th className="text-left p-4 font-medium text-ink/60">Lead score</th>
                  <th className="text-left p-4 font-medium text-ink/60">Status</th>
                  <th className="text-right p-4 font-medium text-ink/60 hidden md:table-cell">Est. Fee</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((r) => (
                  <tr key={r.id} className="border-b border-ink/5 hover:bg-soft/30 transition-colors">
                    <td className="p-4">
                      <Link to={`/app/referrals/${r.id}`} className="font-medium text-ink hover:text-teal">
                        {r.referral_number}
                      </Link>
                      <p className="text-xs text-ink/40 mt-0.5">{r.client_name}</p>
                    </td>
                    <td className="p-4 text-ink/70 hidden md:table-cell">{r.city}, {r.state}</td>
                    <td className="p-4 capitalize text-ink/70 hidden lg:table-cell">{r.opportunity_type}</td>
                    <td className="p-4">
                      <span className="font-bold text-teal">
                        {r.opportunity_type === 'buyer' ? '—' : r.ai_score || '—'}
                      </span>
                    </td>
                    <td className="p-4"><Badge variant={r.status === 'closed' ? 'success' : 'teal'}>{STATUS_LABELS[r.status] || r.status}</Badge></td>
                    <td className="p-4 text-right text-ink/70 hidden md:table-cell">{formatCurrency(r.estimated_referral_fee)}</td>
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
