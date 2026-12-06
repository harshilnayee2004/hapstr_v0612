import { useState } from 'react';
import { FlaskConical } from 'lucide-react';
import useInternalTesters from '@/features/admin/hooks/useInternalTesters';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

export default function InternalTesterSettings() {
  const [email, setEmail] = useState('');
  const { canManage, testers, change } = useInternalTesters();
  const rows = testers.data?.pages.flatMap((page) => page.items) || [];
  const submit = (event) => {
    event.preventDefault();
    if (canManage && !change.isPending && email.trim()) {
      change.mutate({ email }, { onSuccess: () => setEmail('') });
    }
  };

  return (
    <section className="overflow-hidden rounded-xl border border-border/60 bg-card" aria-labelledby="internal-testers-title">
      <div className="border-b border-border/50 p-4">
        <h2 id="internal-testers-title" className="flex items-center gap-2 text-sm font-bold"><FlaskConical className="h-4 w-4 text-primary" aria-hidden="true" />Internal testers</h2>
        <p className="mt-1 text-xs text-muted-foreground">Save tester emails for future data exclusions. This does not send invitations, grant access, or change current reports.</p>
      </div>
      {!canManage ? <p className="p-4 text-sm text-muted-foreground">Only the platform owner can view or manage this list.</p> : <>
        <form onSubmit={submit} className="flex flex-col gap-2 border-b border-border/50 p-4 sm:flex-row sm:items-end">
          <label className="min-w-0 flex-1 text-xs font-semibold">Tester email
            <Input className="mt-1" type="email" maxLength={254} required value={email} onChange={(event) => setEmail(event.target.value)} disabled={change.isPending} placeholder="name@company.com" />
          </label>
          <Button type="submit" disabled={change.isPending || !email.trim()}>{change.isPending && !change.variables?.id ? 'Adding…' : 'Add tester'}</Button>
        </form>
        {change.isError && <p role="alert" className="px-4 pt-3 text-sm text-destructive">{change.error?.response?.data?.message || change.error?.message || 'Could not save the change.'}</p>}
        {testers.isLoading && <p role="status" className="p-4 text-sm text-muted-foreground">Loading testers…</p>}
        {testers.isError && <div className="flex items-center gap-2 p-4"><p role="alert" className="text-sm text-destructive">Could not load tester emails.</p><Button type="button" variant="outline" size="sm" onClick={() => testers.refetch()}>Retry</Button></div>}
        {testers.isSuccess && !rows.length && <p className="p-4 text-sm text-muted-foreground">No internal testers added yet.</p>}
        {rows.length > 0 && <ul className="divide-y divide-border/40">{rows.map((tester) => (
          <li key={tester.id} className="flex items-center justify-between gap-3 px-4 py-2 text-sm">
            <span className="min-w-0 break-all">{tester.email}</span>
            <Button type="button" size="sm" variant="ghost" aria-label={`Remove ${tester.email} from internal testers`} disabled={change.isPending} onClick={() => change.mutate({ id: tester.id })}>{change.isPending && change.variables?.id === tester.id ? 'Removing…' : 'Remove'}</Button>
          </li>
        ))}</ul>}
        {testers.hasNextPage && <div className="p-4"><Button type="button" variant="outline" size="sm" disabled={testers.isFetching} onClick={() => testers.fetchNextPage()}>{testers.isFetchingNextPage ? 'Loading…' : 'Load more'}</Button></div>}
      </>}
    </section>
  );
}