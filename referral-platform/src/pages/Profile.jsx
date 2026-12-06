import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '@/context/AuthContext';
import { AppShell } from '@/components/layout/AppShell';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent } from '@/components/ui/card';
import { CreditCard, Coins, Gift, Network, ChevronRight } from 'lucide-react';

const ACCOUNT_LINKS = [
  { to: '/app/payments', icon: CreditCard, label: 'Payment', hint: 'Card on file for success fees' },
  { to: '/app/credits', icon: Coins, label: 'Credits', hint: 'Unlock outside-network intros' },
  { to: '/app/rewards', icon: Gift, label: 'Rewards', hint: 'Earnings from referrals' },
  { to: '/app/network', icon: Network, label: 'My Network', hint: 'People you know' },
];

export default function Profile() {
  const { agent, user, updateAgent } = useAuth();
  const [form, setForm] = useState({
    full_name: agent?.full_name || '',
    phone: agent?.phone || '',
    brokerage: agent?.brokerage || '',
    markets: agent?.markets || '',
    specialties: agent?.specialties || '',
    years_experience: agent?.years_experience || 0,
  });
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    await updateAgent(agent.id, { ...form, years_experience: Number(form.years_experience) });
    setSaving(false);
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  };

  return (
    <AppShell>
      <div className="max-w-2xl mx-auto space-y-6">
        <div>
          <h1 className="font-display text-2xl font-bold text-ink">Profile</h1>
          <p className="text-sm text-ink/60 mt-1">{user?.email}</p>
        </div>

        <Card>
          <CardContent className="pt-5">
            <h2 className="font-display font-semibold text-ink mb-4">Settings</h2>
            <form onSubmit={handleSave} className="space-y-4">
              <div className="grid md:grid-cols-2 gap-4">
                <div>
                  <label className="text-sm font-medium text-ink/70">Full Name</label>
                  <Input value={form.full_name} onChange={set('full_name')} className="mt-1" />
                </div>
                <div>
                  <label className="text-sm font-medium text-ink/70">Phone</label>
                  <Input value={form.phone} onChange={set('phone')} className="mt-1" />
                </div>
                <div>
                  <label className="text-sm font-medium text-ink/70">Brokerage</label>
                  <Input value={form.brokerage} onChange={set('brokerage')} className="mt-1" />
                </div>
                <div>
                  <label className="text-sm font-medium text-ink/70">Years Experience</label>
                  <Input
                    type="number"
                    value={form.years_experience}
                    onChange={set('years_experience')}
                    className="mt-1"
                  />
                </div>
                <div className="md:col-span-2">
                  <label className="text-sm font-medium text-ink/70">Markets</label>
                  <Input value={form.markets} onChange={set('markets')} className="mt-1" />
                </div>
                <div className="md:col-span-2">
                  <label className="text-sm font-medium text-ink/70">Specialties</label>
                  <Input value={form.specialties} onChange={set('specialties')} className="mt-1" />
                </div>
              </div>
              <div className="flex items-center gap-3">
                <Button type="submit" variant="teal" disabled={saving}>
                  {saving ? 'Saving...' : 'Save Changes'}
                </Button>
                {saved && <span className="text-sm text-teal">Saved!</span>}
              </div>
            </form>
          </CardContent>
        </Card>

        <div className="space-y-2">
          <h2 className="font-display font-semibold text-ink px-1">Account</h2>
          {ACCOUNT_LINKS.map(({ to, icon: Icon, label, hint }) => (
            <Link
              key={to}
              to={to}
              className="flex items-center gap-3 rounded-xl border border-ink/8 bg-paper px-4 py-3.5 hover:border-teal/35 transition-colors"
            >
              <div className="h-9 w-9 rounded-lg bg-ink/5 text-ink/60 flex items-center justify-center">
                <Icon className="h-4 w-4" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-semibold text-ink">{label}</p>
                <p className="text-xs text-ink/45">{hint}</p>
              </div>
              <ChevronRight className="h-4 w-4 text-ink/25" />
            </Link>
          ))}
        </div>
      </div>
    </AppShell>
  );
}
