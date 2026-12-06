import { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { dataApi } from '@/lib/dataApi';
import { AppShell } from '@/components/layout/AppShell';
import { Badge, Card, CardContent, LoadingSpinner } from '@/components/ui/card';
import { ArrowLeft, Star } from 'lucide-react';

export default function AgentProfile() {
  const { id } = useParams();
  const [agent, setAgent] = useState(null);
  const [reviews, setReviews] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([dataApi.getAgent(id), dataApi.listReviews(id)]).then(([a, r]) => {
      setAgent(a);
      setReviews(r);
    }).finally(() => setLoading(false));
  }, [id]);

  if (loading) return <AppShell><LoadingSpinner /></AppShell>;
  if (!agent) return <AppShell><p>Agent not found</p></AppShell>;

  return (
    <AppShell>
      <div className="max-w-3xl mx-auto space-y-6">
        <Link to="/app/agents" className="flex items-center gap-2 text-sm text-ink/60 hover:text-ink"><ArrowLeft className="h-4 w-4" /> Back</Link>

        <div className="bg-paper rounded-2xl border border-ink/8 p-8">
          <div className="flex flex-col sm:flex-row items-center gap-6">
            {agent.photo_url ? (
              <img src={agent.photo_url} alt="" className="h-24 w-24 rounded-full object-cover" />
            ) : (
              <div className="h-24 w-24 rounded-full bg-teal/10 flex items-center justify-center text-3xl font-bold text-teal">{agent.full_name?.[0]}</div>
            )}
            <div className="text-center sm:text-left">
              <h1 className="font-display text-2xl font-bold text-ink">{agent.full_name}</h1>
              <p className="text-ink/60">{agent.brokerage}</p>
              <div className="flex items-center justify-center sm:justify-start gap-1 mt-2 text-amber">
                <Star className="h-4 w-4 fill-current" />
                <span className="font-medium">{agent.rating}</span>
                <span className="text-ink/40 text-sm ml-1">({reviews.length} reviews)</span>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-4 mt-8 text-center">
            <div><p className="font-display text-xl font-bold text-ink">{agent.transactions_count}</p><p className="text-xs text-ink/50">Transactions</p></div>
            <div><p className="font-display text-xl font-bold text-teal">{agent.close_rate}%</p><p className="text-xs text-ink/50">Close Rate</p></div>
            <div><p className="font-display text-xl font-bold text-ink">{agent.years_experience}yr</p><p className="text-xs text-ink/50">Experience</p></div>
          </div>

          <div className="flex flex-wrap gap-2 mt-6">
            <Badge variant="teal" className="capitalize">{agent.role}</Badge>
            <Badge className="capitalize">{agent.buyer_seller_specialty}</Badge>
            <Badge>{agent.availability}</Badge>
          </div>
        </div>

        <Card><CardContent className="pt-5">
          <h3 className="font-display font-semibold mb-3">Markets & Specialties</h3>
          <p className="text-sm text-ink/70"><strong>Markets:</strong> {agent.markets}</p>
          <p className="text-sm text-ink/70 mt-2"><strong>Specialties:</strong> {agent.specialties}</p>
          <p className="text-sm text-ink/70 mt-2"><strong>Price Range:</strong> ${(agent.price_min || 0).toLocaleString()} – ${(agent.price_max || 0).toLocaleString()}</p>
        </CardContent></Card>

        {reviews.length > 0 && (
          <Card><CardContent className="pt-5">
            <h3 className="font-display font-semibold mb-4">Reviews</h3>
            {reviews.map((r) => (
              <div key={r.id} className="border-b border-ink/5 pb-3 mb-3 last:border-0">
                <div className="flex items-center gap-1 text-amber mb-1">
                  {Array.from({ length: r.rating }).map((_, i) => <Star key={i} className="h-3 w-3 fill-current" />)}
                </div>
                <p className="text-sm text-ink/70">{r.comment}</p>
              </div>
            ))}
          </CardContent></Card>
        )}
      </div>
    </AppShell>
  );
}
