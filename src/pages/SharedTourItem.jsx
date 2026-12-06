import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { Loader2, Lock } from 'lucide-react';
import { base44 } from '@/api/base44Client';
import SharedTourItemContent from '@/components/openhouse/SharedTourItemContent';

export default function SharedTourItem() {
  const { inviteToken } = useParams();
  const [state, setState] = useState({ loading: true });
  useEffect(() => {
    let cancelled = false;
    setState({ loading: true });
    base44.functions.invoke('tourItemInvite', { action: 'view', token: inviteToken })
      .then(({ data }) => { if (!cancelled) setState(data.error ? { error: data.error } : { item: data.item }); })
      .catch((e) => { if (!cancelled) setState({ error: e.response?.data?.error || 'Could not load this shared item. Please try again.', notFound: e.response?.status === 404 }); });
    return () => { cancelled = true; };
  }, [inviteToken]);
  useEffect(() => {
    if (!state.notFound) return;
    const meta = document.createElement('meta');
    meta.name = 'prerender-status-code'; meta.content = '404';
    document.head.appendChild(meta);
    return () => meta.remove();
  }, [state.notFound]);
  return (
    <main className="min-h-screen bg-background px-4 py-8 text-foreground">
      <div className="mx-auto max-w-3xl space-y-4">
        <h1 className="text-xl font-semibold">Shared tour item</h1>
        <p className="flex items-center gap-2 text-sm text-muted-foreground"><Lock className="h-4 w-4" /> Sign-in required. Only this item is shared.</p>
        {state.loading ? <Loader2 className="h-6 w-6 animate-spin text-primary" />
          : state.error ? <p role="alert">{state.error}</p>
          : state.item ? <SharedTourItemContent item={state.item} /> : null}
      </div>
    </main>
  );
}