import { useEffect, useState } from 'react';
import { dataApi } from '@/lib/dataApi';
import { AppShell } from '@/components/layout/AppShell';
import { LoadingSpinner } from '@/components/ui/card';
import { formatCurrency } from '@/lib/utils';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, LineChart, Line, PieChart, Pie, Cell } from 'recharts';

const COLORS = ['#0F766E', '#D97706', '#0B1F2A', '#94a3b8', '#34d399'];

export default function Analytics() {
  const [referrals, setReferrals] = useState([]);
  const [fees, setFees] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([dataApi.listReferrals(), dataApi.listFees()]).then(([r, f]) => {
      setReferrals(r);
      setFees(f);
    }).finally(() => setLoading(false));
  }, []);

  if (loading) return <AppShell><LoadingSpinner /></AppShell>;

  const byStatus = Object.entries(
    referrals.reduce((acc, r) => { acc[r.status] = (acc[r.status] || 0) + 1; return acc; }, {})
  ).map(([name, value]) => ({ name: name.replace('_', ' '), value }));

  const byType = Object.entries(
    referrals.reduce((acc, r) => { acc[r.opportunity_type] = (acc[r.opportunity_type] || 0) + 1; return acc; }, {})
  ).map(([name, count]) => ({ name, count }));

  const scoreData = referrals.filter((r) => r.ai_score).map((r) => ({
    name: r.referral_number?.slice(-6),
    score: r.ai_score,
    fee: r.estimated_referral_fee || 0,
  })).slice(0, 8);

  const feeData = fees.map((f) => ({
    name: f.referral_id?.slice(-6),
    fee: f.referral_fee,
    status: f.payment_status,
  }));

  return (
    <AppShell>
      <div className="max-w-6xl mx-auto space-y-8">
        <div>
          <h1 className="font-display text-2xl font-bold text-ink">Analytics</h1>
          <p className="text-sm text-ink/60 mt-1">Referral performance insights</p>
        </div>

        <div className="grid md:grid-cols-2 gap-6">
          <div className="bg-paper rounded-xl border border-ink/8 p-5">
            <h3 className="font-display font-semibold mb-4">Pipeline by Status</h3>
            <ResponsiveContainer width="100%" height={250}>
              <BarChart data={byStatus}>
                <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip />
                <Bar dataKey="value" fill="#0F766E" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>

          <div className="bg-paper rounded-xl border border-ink/8 p-5">
            <h3 className="font-display font-semibold mb-4">By Opportunity Type</h3>
            <ResponsiveContainer width="100%" height={250}>
              <PieChart>
                <Pie data={byType} dataKey="count" nameKey="name" cx="50%" cy="50%" outerRadius={80} label>
                  {byType.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
                </Pie>
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
          </div>

          <div className="bg-paper rounded-xl border border-ink/8 p-5 md:col-span-2">
            <h3 className="font-display font-semibold mb-4">AI Scores vs Est. Fees</h3>
            <ResponsiveContainer width="100%" height={280}>
              <LineChart data={scoreData}>
                <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                <YAxis yAxisId="left" tick={{ fontSize: 11 }} />
                <YAxis yAxisId="right" orientation="right" tick={{ fontSize: 11 }} />
                <Tooltip formatter={(v, name) => name === 'fee' ? formatCurrency(v) : v} />
                <Line yAxisId="left" type="monotone" dataKey="score" stroke="#0F766E" strokeWidth={2} dot={{ r: 4 }} />
                <Line yAxisId="right" type="monotone" dataKey="fee" stroke="#D97706" strokeWidth={2} dot={{ r: 4 }} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </AppShell>
  );
}
