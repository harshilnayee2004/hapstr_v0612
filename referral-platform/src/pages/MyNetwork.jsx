import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '@/context/AuthContext';
import { dataApi } from '@/lib/dataApi';
import { AppShell } from '@/components/layout/AppShell';
import { Card, CardContent, LoadingSpinner } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Search, Users, ArrowRight } from 'lucide-react';

export default function MyNetwork() {
  const { agent } = useAuth();
  const [connections, setConnections] = useState([]);
  const [agents, setAgents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');

  useEffect(() => {
    Promise.all([dataApi.listNetworkConnections(), dataApi.listAgents()])
      .then(([conns, ags]) => {
        setConnections(conns);
        setAgents(ags);
      })
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <AppShell>
        <LoadingSpinner />
      </AppShell>
    );
  }

  const firstDegree = connections
    .filter((c) => c.status === 'active' && c.degree === 1)
    .flatMap((c) => {
      const otherId = c.from_agent_id === agent?.id ? c.to_agent_id : c.from_agent_id;
      if (c.from_agent_id !== agent?.id && c.to_agent_id !== agent?.id) return [];
      const other = agents.find((a) => a.id === otherId);
      return other ? [{ agent: other, strength: c.strength }] : [];
    })
    .filter((item, i, arr) => arr.findIndex((x) => x.agent.id === item.agent.id) === i);

  const filtered = firstDegree.filter(({ agent: a }) => {
    if (!search) return true;
    const q = search.toLowerCase();
    return (
      a.full_name?.toLowerCase().includes(q) ||
      a.brokerage?.toLowerCase().includes(q) ||
      a.markets?.toLowerCase().includes(q)
    );
  });

  return (
    <AppShell>
      <div className="max-w-4xl mx-auto space-y-6 animate-fade-up">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <p className="text-xs font-semibold tracking-[0.16em] uppercase text-teal mb-1">Network</p>
            <h1 className="font-display text-2xl md:text-3xl font-bold text-ink">My Network</h1>
            <p className="text-sm text-ink/55 mt-1">{firstDegree.length} direct connections</p>
          </div>
          <Link to="/app/find">
            <Button variant="teal" className="gap-2">
              <Search className="h-4 w-4" /> Find Someone
            </Button>
          </Link>
        </div>

        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-ink/30" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search connections..."
            className="pl-10"
          />
        </div>

        <div className="grid sm:grid-cols-2 gap-3">
          {filtered.length === 0 ? (
            <p className="text-sm text-ink/40 col-span-2 text-center py-12">No connections found.</p>
          ) : (
            filtered.map(({ agent: a, strength }) => (
              <Card key={a.id}>
                <CardContent className="pt-5 pb-5">
                  <div className="flex items-start gap-3">
                    <div className="h-10 w-10 rounded-full bg-teal/15 text-teal flex items-center justify-center text-sm font-bold shrink-0">
                      {a.full_name?.[0]}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="font-semibold text-ink truncate">{a.full_name}</p>
                      <p className="text-xs text-ink/50 truncate">{a.brokerage}</p>
                      <p className="text-xs text-ink/40 mt-1">{a.markets}</p>
                      {strength != null && (
                        <p className="text-[10px] text-teal mt-1 font-medium">Strength: {strength}</p>
                      )}
                    </div>
                    <Link to={`/app/agents/${a.id}`}>
                      <ArrowRight className="h-4 w-4 text-ink/30 hover:text-teal" />
                    </Link>
                  </div>
                </CardContent>
              </Card>
            ))
          )}
        </div>

        <Card className="bg-teal/5 border-teal/15">
          <CardContent className="pt-5 pb-5 flex items-center gap-4">
            <Users className="h-8 w-8 text-teal shrink-0" />
            <div className="flex-1">
              <p className="font-medium text-ink">Need someone outside your network?</p>
              <p className="text-sm text-ink/55">Use Find Someone to search beyond your connections.</p>
            </div>
            <Link to="/app/find">
              <Button variant="teal" size="sm">Find Someone</Button>
            </Link>
          </CardContent>
        </Card>
      </div>
    </AppShell>
  );
}
