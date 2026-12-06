import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { dataApi } from '@/lib/dataApi';
import { AppShell } from '@/components/layout/AppShell';
import { Badge, LoadingSpinner } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Search, Star } from 'lucide-react';

export default function AgentsMarketplace() {
  const [agents, setAgents] = useState([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    dataApi.listAgents().then((a) => setAgents(a.filter((ag) => ag.role !== 'admin'))).finally(() => setLoading(false));
  }, []);

  const filtered = agents.filter((a) => {
    const q = search.toLowerCase();
    return !q || [a.full_name, a.brokerage, a.markets, a.specialties].some((f) => f?.toLowerCase().includes(q));
  });

  return (
    <AppShell>
      <div className="max-w-6xl mx-auto space-y-6">
        <div>
          <h1 className="font-display text-2xl font-bold text-ink">Agent Marketplace</h1>
          <p className="text-sm text-ink/60 mt-1">Find vetted agents by market and specialty</p>
        </div>

        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-ink/30" />
          <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search agents, markets, specialties..." className="pl-10" />
        </div>

        {loading ? <LoadingSpinner /> : (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {filtered.map((a) => (
              <Link key={a.id} to={`/app/agents/${a.id}`}
                className="bg-paper rounded-xl border border-ink/8 p-5 hover:border-teal/30 hover:shadow-sm transition-all group">
                <div className="flex items-center gap-4">
                  {a.photo_url ? (
                    <img src={a.photo_url} alt="" className="h-14 w-14 rounded-full object-cover" />
                  ) : (
                    <div className="h-14 w-14 rounded-full bg-teal/10 flex items-center justify-center font-bold text-teal">{a.full_name?.[0]}</div>
                  )}
                  <div className="flex-1 min-w-0">
                    <h3 className="font-display font-semibold text-ink group-hover:text-teal transition-colors truncate">{a.full_name}</h3>
                    <p className="text-xs text-ink/50 truncate">{a.brokerage}</p>
                  </div>
                </div>
                <div className="flex items-center gap-1 mt-3 text-amber">
                  <Star className="h-3.5 w-3.5 fill-current" />
                  <span className="text-sm font-medium">{a.rating || '—'}</span>
                  <span className="text-xs text-ink/40 ml-1">· {a.transactions_count || 0} deals</span>
                </div>
                <p className="text-xs text-ink/50 mt-2 line-clamp-1">{a.markets}</p>
                <div className="flex gap-2 mt-3">
                  <Badge variant="teal" className="capitalize">{a.buyer_seller_specialty || 'both'}</Badge>
                  <Badge>{a.close_rate}% close</Badge>
                </div>
              </Link>
            ))}
          </div>
        )}
      </div>
    </AppShell>
  );
}
