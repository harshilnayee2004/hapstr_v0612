import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/context/AuthContext';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

export default function Onboarding() {
  const { user, agent, createAgent } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({
    full_name: user?.full_name || '',
    email: user?.email || '',
    phone: '',
    brokerage: '',
    license_number: '',
    license_state: '',
    mls_id: '',
    mls_board: '',
    role: 'both',
    markets: '',
    years_experience: 5,
    buyer_seller_specialty: 'both',
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  if (agent) {
    navigate('/app');
    return null;
  }

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      await createAgent({
        ...form,
        user_id: user.id,
        markets: form.markets
          .split(',')
          .map((m) => m.trim())
          .filter(Boolean)
          .join(', '),
        years_experience: Number(form.years_experience) || 0,
        availability: 'available',
        payment_method_status: 'none',
      });
      // Stay on the real Base44 session — do not flip into demo mode after a successful save.
      navigate('/app');
    } catch (err) {
      setError(err?.message || 'Could not save your profile. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  return (
    <div className="min-h-screen bg-soft py-12 px-4">
      <div className="max-w-2xl mx-auto">
        <div className="text-center mb-8">
          <h1 className="font-display text-3xl font-bold text-ink">Complete your profile</h1>
          <p className="text-ink/60 mt-2">Tell us about your practice so we can match you with the right referrals.</p>
        </div>

        <form onSubmit={handleSubmit} className="bg-paper rounded-2xl border border-ink/8 p-8 shadow-sm space-y-5">
          <div className="grid md:grid-cols-2 gap-4">
            <div><label className="text-sm font-medium text-ink/70">Full Name</label><Input value={form.full_name} onChange={set('full_name')} className="mt-1" required /></div>
            <div><label className="text-sm font-medium text-ink/70">Email</label><Input value={form.email} onChange={set('email')} className="mt-1" required /></div>
            <div><label className="text-sm font-medium text-ink/70">Phone</label><Input value={form.phone} onChange={set('phone')} className="mt-1" required /></div>
            <div><label className="text-sm font-medium text-ink/70">Brokerage</label><Input value={form.brokerage} onChange={set('brokerage')} className="mt-1" required /></div>
            <div><label className="text-sm font-medium text-ink/70">License #</label><Input value={form.license_number} onChange={set('license_number')} className="mt-1" required /></div>
            <div><label className="text-sm font-medium text-ink/70">License State</label><Input value={form.license_state} onChange={set('license_state')} className="mt-1" required /></div>
            <div><label className="text-sm font-medium text-ink/70">MLS ID</label><Input value={form.mls_id} onChange={set('mls_id')} placeholder="Optional" className="mt-1" /></div>
            <div><label className="text-sm font-medium text-ink/70">MLS Board</label><Input value={form.mls_board} onChange={set('mls_board')} placeholder="e.g. CRMLS, Bright MLS" className="mt-1" /></div>
            <div>
              <label className="text-sm font-medium text-ink/70">Role</label>
              <select value={form.role} onChange={set('role')} className="mt-1 flex h-10 w-full rounded-lg border border-ink/10 bg-paper px-3 text-sm">
                <option value="both">Both (Refer & Receive)</option>
                <option value="referring">Referring Only</option>
                <option value="receiving">Receiving Only</option>
              </select>
            </div>
            <div>
              <label className="text-sm font-medium text-ink/70">Specialty</label>
              <select value={form.buyer_seller_specialty} onChange={set('buyer_seller_specialty')} className="mt-1 flex h-10 w-full rounded-lg border border-ink/10 bg-paper px-3 text-sm">
                <option value="both">Buyer & Seller</option>
                <option value="buyer">Buyer</option>
                <option value="seller">Seller</option>
              </select>
            </div>
            <div className="md:col-span-2"><label className="text-sm font-medium text-ink/70">Markets (comma-separated)</label><Input value={form.markets} onChange={set('markets')} placeholder="Austin, Dallas, Houston" className="mt-1" required /></div>
            <div><label className="text-sm font-medium text-ink/70">Years Experience</label><Input type="number" value={form.years_experience} onChange={set('years_experience')} className="mt-1" /></div>
          </div>
          {error && (
            <p className="text-sm text-red-600 bg-red-50 border border-red-100 rounded-lg px-3 py-2">{error}</p>
          )}
          <Button type="submit" variant="teal" className="w-full" disabled={loading}>
            {loading ? 'Saving...' : 'Complete setup'}
          </Button>
        </form>
      </div>
    </div>
  );
}
