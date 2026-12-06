import { useEffect, useState } from 'react';
import { useAuth } from '@/context/AuthContext';
import { dataApi } from '@/lib/dataApi';
import { getBalance, purchasePackage } from '@/services/credits';
import { AppShell } from '@/components/layout/AppShell';
import { Card, CardContent, MetricCard, LoadingSpinner } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { formatCurrency } from '@/lib/utils';
import { Coins, CreditCard } from 'lucide-react';

export default function Credits() {
  const { agent } = useAuth();
  const [balance, setBalance] = useState(0);
  const [packages, setPackages] = useState([]);
  const [ledger, setLedger] = useState([]);
  const [loading, setLoading] = useState(true);
  const [buying, setBuying] = useState(null);

  const load = async () => {
    if (!agent) return;
    const [bal, pkgs, entries] = await Promise.all([
      getBalance(agent.id),
      dataApi.listCreditPackages(),
      dataApi.listCreditLedger(agent.id),
    ]);
    setBalance(bal);
    setPackages(pkgs.filter((p) => p.active !== false).sort((a, b) => (a.sort_order || 0) - (b.sort_order || 0)));
    setLedger(entries.reverse());
    setLoading(false);
  };

  useEffect(() => {
    load();
  }, [agent?.id]);

  const handleBuy = async (pkg) => {
    setBuying(pkg.id);
    try {
      const newBal = await purchasePackage(agent.id, pkg);
      setBalance(newBal);
      const entries = await dataApi.listCreditLedger(agent.id);
      setLedger(entries.reverse());
    } catch (err) {
      alert(err.message);
    } finally {
      setBuying(null);
    }
  };

  if (loading) {
    return (
      <AppShell>
        <LoadingSpinner />
      </AppShell>
    );
  }

  return (
    <AppShell>
      <div className="max-w-4xl mx-auto space-y-8 animate-fade-up">
        <div>
          <p className="text-xs font-semibold tracking-[0.16em] uppercase text-teal mb-1">Credits</p>
          <h1 className="font-display text-2xl md:text-3xl font-bold text-ink">Credits & Ledger</h1>
        </div>

        <div className="grid sm:grid-cols-2 gap-4">
          <MetricCard label="Current Balance" value={balance} sub="credits" />
          <Card className="bg-teal/5 border-teal/15">
            <CardContent className="pt-5 flex items-center gap-3">
              <Coins className="h-8 w-8 text-teal" />
              <div>
                <p className="text-sm font-medium text-ink">In-network referrals are free</p>
                <p className="text-xs text-ink/50">Outside network unlocks cost 25 credits each</p>
              </div>
            </CardContent>
          </Card>
        </div>

        <div>
          <h2 className="font-display text-lg font-semibold mb-4">Buy Credits</h2>
          <div className="grid sm:grid-cols-3 gap-4">
            {packages.map((pkg) => (
              <Card key={pkg.id} className="hover:border-teal/30 transition-colors">
                <CardContent className="pt-5 pb-5 text-center">
                  <p className="font-display font-bold text-xl text-ink">{pkg.name}</p>
                  <p className="text-3xl font-bold text-teal mt-2 tabular-nums">
                    {pkg.credits + (pkg.bonus_credits || 0)}
                  </p>
                  <p className="text-xs text-ink/40">credits{pkg.bonus_credits ? ` (+${pkg.bonus_credits} bonus)` : ''}</p>
                  <p className="text-lg font-semibold text-ink mt-3">{formatCurrency(pkg.price_usd)}</p>
                  <Button
                    variant="teal"
                    size="sm"
                    className="w-full mt-4 gap-1"
                    disabled={buying === pkg.id}
                    onClick={() => handleBuy(pkg)}
                  >
                    <CreditCard className="h-3.5 w-3.5" />
                    {buying === pkg.id ? 'Processing...' : 'Buy (Mock)'}
                  </Button>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>

        <div>
          <h2 className="font-display text-lg font-semibold mb-4">Ledger</h2>
          {ledger.length === 0 ? (
            <p className="text-sm text-ink/40">No transactions yet.</p>
          ) : (
            <div className="space-y-2">
              {ledger.map((entry) => (
                <div key={entry.id} className="flex items-center justify-between p-3 bg-soft rounded-lg text-sm">
                  <div>
                    <p className="font-medium text-ink">{entry.created_note || entry.reason}</p>
                    <p className="text-xs text-ink/40">{entry.reason}</p>
                  </div>
                  <div className="text-right">
                    <p className={`font-bold tabular-nums ${entry.delta > 0 ? 'text-teal' : 'text-amber'}`}>
                      {entry.delta > 0 ? '+' : ''}{entry.delta}
                    </p>
                    <p className="text-xs text-ink/40">bal: {entry.balance_after}</p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </AppShell>
  );
}
