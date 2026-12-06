import { useEffect, useState } from 'react';
import { useAuth } from '@/context/AuthContext';
import { dataApi } from '@/lib/dataApi';
import { calculateReferralFee } from '@/services/feeCalculator';
import { createRewardsForPath } from '@/services/rewards';
import { createCharge } from '@/services/stripeMock';
import { AppShell } from '@/components/layout/AppShell';
import { Card, CardContent, Badge, MetricCard, LoadingSpinner } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { formatCurrency } from '@/lib/utils';
import { Shield, CheckCircle } from 'lucide-react';

const TABS = ['verification', 'verticals', 'fee_bands', 'packages', 'rewards'];

export default function Admin() {
  const { isAdmin } = useAuth();
  const [tab, setTab] = useState('verification');
  const [transactions, setTransactions] = useState([]);
  const [settings, setSettings] = useState(null);
  const [verticals, setVerticals] = useState([]);
  const [feeBands, setFeeBands] = useState([]);
  const [packages, setPackages] = useState([]);
  const [loading, setLoading] = useState(true);
  const [settingsForm, setSettingsForm] = useState({});

  const load = () => {
    Promise.all([
      dataApi.listTransactions(),
      dataApi.getSettings(),
      dataApi.listVerticals(),
      dataApi.listSuccessFeeBands(),
      dataApi.listCreditPackages(),
    ]).then(([t, s, v, fb, pkgs]) => {
      setTransactions(t);
      setSettings(s);
      setSettingsForm(s);
      setVerticals(v);
      setFeeBands(fb);
      setPackages(pkgs);
    }).finally(() => setLoading(false));
  };

  useEffect(() => { load(); }, []);

  const pending = transactions.filter((t) => t.verification_status === 'pending_verification');

  const handleVerify = async (txn) => {
    const feeCalc = calculateReferralFee({
      salePrice: txn.purchase_price || txn.estimated_commission / 0.03,
      actualCommission: txn.actual_commission,
      referralPercent: txn.referral_percent || settings?.default_referral_percent || 25,
      minimumFee: settings?.minimum_referral_fee || 500,
    });

    const referral = await dataApi.getReferral(txn.referral_id);
    const paths = await dataApi.listReferralPaths(txn.referral_id);
    let pathNodes = [];
    if (paths[0]?.path_json) {
      try { pathNodes = JSON.parse(paths[0].path_json); } catch { /* ignore */ }
    }

    const successFee = referral?.success_fee_amount || feeCalc.referral_fee;

    await dataApi.updateTransaction(txn.id, {
      verification_status: 'verified',
      status: 'closed',
      actual_commission: feeCalc.actual_commission,
      referral_fee: successFee,
    });

    const fee = await dataApi.createFee({
      referral_id: txn.referral_id,
      transaction_id: txn.id,
      referring_agent_id: referral?.referring_agent_id || 'agent-004',
      receiving_agent_id: referral?.receiving_agent_id || 'agent-001',
      sale_price: feeCalc.sale_price || txn.purchase_price || 0,
      actual_commission: feeCalc.actual_commission,
      referral_percent: 0,
      referral_fee: successFee,
      payment_status: 'payable',
      due_date: new Date(Date.now() + 30 * 86400000).toISOString().split('T')[0],
    });

    // Charge the fixed success fee authorized at accept — never a recomputed %
    const charge = await createCharge({ amount: successFee, referralFeeId: fee.id });
    await dataApi.createPayment({
      referral_fee_id: fee.id,
      amount: successFee,
      status: charge.status,
      stripe_payment_intent_id: charge.stripe_payment_intent_id,
      paid_at: charge.paid_at,
      failure_reason: charge.failure_reason,
    });

    if (charge.status === 'succeeded') {
      await dataApi.updateFee(fee.id, { payment_status: 'paid', paid_date: new Date().toISOString().split('T')[0] });
    }

    await dataApi.updateReferral(txn.referral_id, { status: 'closed' });

    if (pathNodes.length > 0) {
      await createRewardsForPath(dataApi, {
        successFeeAmount: successFee,
        path: pathNodes,
        referralId: txn.referral_id,
        originatorId: referral?.referring_agent_id,
      });
      await dataApi.createNotification({
        user_id: 'user-demo-001',
        type: 'reward_created',
        title: 'Connector rewards created',
        body: `Rewards created for verified referral ${referral?.referral_number}`,
        referral_id: txn.referral_id,
        read: false,
      });
    }

    await dataApi.createEvent({
      referral_id: txn.referral_id,
      transaction_id: txn.id,
      event_type: 'verification',
      from_status: 'pending_verification',
      to_status: 'verified',
      note: `Verified. Fixed success fee: ${formatCurrency(successFee)}. Payment ${charge.status}.`,
      created_by: 'admin',
    });

    load();
  };

  const saveSettings = async () => {
    await dataApi.updateSettings({
      default_referral_percent: Number(settingsForm.default_referral_percent),
      minimum_referral_fee: Number(settingsForm.minimum_referral_fee),
      payment_terms_days: Number(settingsForm.payment_terms_days),
      payment_terms_version: settingsForm.payment_terms_version,
    });
    load();
  };

  const updateBand = async (band) => {
    await dataApi.updateSuccessFeeBand(band.id, { fee_amount: Number(band.fee_amount) });
    load();
  };

  if (!isAdmin) {
    return (
      <AppShell>
        <div className="text-center py-16">
          <Shield className="h-12 w-12 text-ink/20 mx-auto mb-4" />
          <p className="text-ink/60">Admin access required. In demo, switch persona to Admin (or Quick test login → Admin).</p>
        </div>
      </AppShell>
    );
  }

  if (loading) return <AppShell><LoadingSpinner /></AppShell>;

  return (
    <AppShell>
      <div className="max-w-5xl mx-auto space-y-8">
        <div>
          <h1 className="font-display text-2xl font-bold text-ink flex items-center gap-2">
            <Shield className="h-6 w-6 text-teal" /> Admin
          </h1>
        </div>

        <div className="flex flex-wrap gap-2 border-b border-ink/8 pb-2">
          {TABS.map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setTab(t)}
              className={`px-3 py-1.5 rounded-lg text-sm font-medium capitalize ${
                tab === t ? 'bg-teal text-paper' : 'text-ink/60 hover:bg-ink/5'
              }`}
            >
              {t.replace('_', ' ')}
            </button>
          ))}
        </div>

        {tab === 'verification' && (
          <>
            <div className="grid sm:grid-cols-3 gap-4">
              <MetricCard label="Pending Verification" value={pending.length} />
              <MetricCard label="Success Fee Bands" value={feeBands.length} />
              <MetricCard label="Credit Packages" value={packages.length} />
            </div>
            <Card>
              <CardContent className="pt-5">
                <h3 className="font-display font-semibold mb-4">Verification Queue</h3>
                {pending.length === 0 ? <p className="text-sm text-ink/40">No pending verifications</p> : (
                  <div className="space-y-3">
                    {pending.map((t) => (
                      <div key={t.id} className="flex items-center justify-between p-4 bg-soft rounded-lg">
                        <div>
                          <p className="font-medium text-sm">{t.property_address}</p>
                          <p className="text-xs text-ink/50">{formatCurrency(t.purchase_price)} · {t.status}</p>
                        </div>
                        <Button variant="teal" size="sm" onClick={() => handleVerify(t)} className="gap-1">
                          <CheckCircle className="h-4 w-4" /> Verify & Charge
                        </Button>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
            <Card>
              <CardContent className="pt-5">
                <h3 className="font-display font-semibold mb-4">Platform Settings</h3>
                <div className="grid sm:grid-cols-2 gap-4">
                  <div><label className="text-sm text-ink/70">Default Referral %</label><Input type="number" value={settingsForm.default_referral_percent} onChange={(e) => setSettingsForm({ ...settingsForm, default_referral_percent: e.target.value })} className="mt-1" /></div>
                  <div><label className="text-sm text-ink/70">Minimum Fee</label><Input type="number" value={settingsForm.minimum_referral_fee} onChange={(e) => setSettingsForm({ ...settingsForm, minimum_referral_fee: e.target.value })} className="mt-1" /></div>
                  <div><label className="text-sm text-ink/70">Payment Terms (days)</label><Input type="number" value={settingsForm.payment_terms_days} onChange={(e) => setSettingsForm({ ...settingsForm, payment_terms_days: e.target.value })} className="mt-1" /></div>
                  <div><label className="text-sm text-ink/70">Terms Version</label><Input value={settingsForm.payment_terms_version} onChange={(e) => setSettingsForm({ ...settingsForm, payment_terms_version: e.target.value })} className="mt-1" /></div>
                </div>
                <Button variant="teal" className="mt-4" onClick={saveSettings}>Save Settings</Button>
              </CardContent>
            </Card>
          </>
        )}

        {tab === 'verticals' && (
          <Card>
            <CardContent className="pt-5">
              <h3 className="font-display font-semibold mb-4">Verticals</h3>
              <div className="space-y-3">
                {verticals.map((v) => (
                  <div key={v.id} className="flex items-center justify-between p-4 bg-soft rounded-lg">
                    <div>
                      <p className="font-medium">{v.name}</p>
                      <p className="text-xs text-ink/50">{v.slug} · {v.opportunity_types}</p>
                    </div>
                    <Badge variant={v.active ? 'teal' : 'default'}>{v.active ? 'Active' : 'Inactive'}</Badge>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        )}

        {tab === 'fee_bands' && (
          <Card>
            <CardContent className="pt-5">
              <h3 className="font-display font-semibold mb-4">Success Fee Bands</h3>
              <p className="text-xs text-ink/50 mb-4">Fixed dollar fees — never shown as percentages to users.</p>
              <div className="space-y-3">
                {feeBands.map((b) => (
                  <div key={b.id} className="flex items-center gap-4 p-3 bg-soft rounded-lg text-sm">
                    <span className="capitalize w-24">{b.vertical_slug?.replace('_', ' ')}</span>
                    <span className="text-ink/50">{formatCurrency(b.min_value)} – {b.max_value ? formatCurrency(b.max_value) : '∞'}</span>
                    <Input
                      type="number"
                      value={b.fee_amount}
                      onChange={(e) => setFeeBands(feeBands.map((x) => x.id === b.id ? { ...x, fee_amount: e.target.value } : x))}
                      className="w-28 h-8"
                    />
                    <Button size="sm" variant="outline" onClick={() => updateBand(b)}>Save</Button>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        )}

        {tab === 'packages' && (
          <Card>
            <CardContent className="pt-5">
              <h3 className="font-display font-semibold mb-4">Credit Packages</h3>
              <div className="grid sm:grid-cols-3 gap-4">
                {packages.map((p) => (
                  <div key={p.id} className="p-4 bg-soft rounded-xl text-center">
                    <p className="font-bold">{p.name}</p>
                    <p className="text-2xl font-bold text-teal mt-2">{p.credits + (p.bonus_credits || 0)}</p>
                    <p className="text-xs text-ink/40">credits</p>
                    <p className="font-semibold mt-2">{formatCurrency(p.price_usd)}</p>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        )}

        {tab === 'rewards' && (
          <Card>
            <CardContent className="pt-5">
              <h3 className="font-display font-semibold mb-4">Reward Rules Summary</h3>
              <ul className="space-y-2 text-sm text-ink/70">
                <li>• Connector pool is split equally among path connectors on verified outcomes</li>
                <li>• Originator and recipient receive remaining success fee allocation</li>
                <li>• Rewards shown as fixed dollar amounts only — never percentages</li>
                <li>• Unregistered connectors receive claim tokens via /claim/:token</li>
                <li>• In-network referrals are free; outside network costs 25 credits to unlock</li>
              </ul>
            </CardContent>
          </Card>
        )}
      </div>
    </AppShell>
  );
}
