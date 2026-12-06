import { useState } from 'react';
import { FlaskConical } from 'lucide-react';
import useInternalTesters from '@/features/admin/hooks/useInternalTesters';

/* Daisy 6 Dec: same section/card language as Admin access (16px title, 14px body, adm-input/adm-btn). */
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
    <section className="adm-reveal overflow-hidden rounded-[12px] border border-ds-border bg-ds-surface shadow-ds-1" aria-labelledby="internal-testers-title">
      <div className="border-b border-ds-divider p-4 sm:p-6">
        <h2 id="internal-testers-title" className="flex items-center gap-2 text-[16px] font-semibold leading-6 text-ds-text-1"><FlaskConical className="h-4 w-4 text-ds-text-2" aria-hidden="true" />Internal testers</h2>
        <p className="mt-1 max-w-xl text-[14px] leading-5 text-ds-text-2">Save tester emails for future data exclusions. This doesn&apos;t send invites, grant access or change current reports.</p>
      </div>
      {!canManage ? <p className="p-4 text-[14px] text-ds-text-2 sm:px-6">Only the platform owner can view or manage this list.</p> : <>
        <form onSubmit={submit} className="flex flex-col gap-3 border-b border-ds-divider p-4 sm:flex-row sm:items-end sm:px-6">
          <label className="min-w-0 flex-1 text-[12px] font-semibold text-ds-text-2">Tester email
            <input className="adm-input mt-2" type="email" maxLength={254} required value={email} onChange={(event) => setEmail(event.target.value)} disabled={change.isPending} placeholder="name@company.com" />
          </label>
          <button type="submit" className="adm-btn adm-press" disabled={change.isPending || !email.trim()}>{change.isPending && !change.variables?.id ? 'Adding…' : 'Add tester'}</button>
        </form>
        {change.isError && <p role="alert" className="px-4 pt-3 text-[14px] text-[#B91C1C] sm:px-6">{change.error?.response?.data?.message || change.error?.message || 'Could not save the change.'}</p>}
        {testers.isLoading && <div role="status" aria-label="Loading testers" className="space-y-3 p-4 sm:px-6"><div className="ds-skel h-3 w-1/2" /><div className="ds-skel h-3 w-1/3" /></div>}
        {testers.isError && <div className="flex items-center justify-between gap-3 bg-[#FEF2F2] p-4 sm:px-6"><p role="alert" className="text-[14px] text-[#991B1B]">Couldn&apos;t load tester emails.</p><button type="button" className="adm-btn adm-btn-sm adm-press" onClick={() => testers.refetch()}>Retry</button></div>}
        {testers.isSuccess && !rows.length && <p className="p-4 text-[14px] text-ds-text-2 sm:px-6">No internal testers yet. Add the first email above.</p>}
        {rows.length > 0 && <ul className="divide-y divide-ds-divider">{rows.map((tester) => (
          <li key={tester.id} className="flex items-center justify-between gap-3 px-4 py-3 text-[14px] transition-colors duration-150 hover:bg-[#F8FAFC] sm:px-6">
            <span className="min-w-0 break-all text-ds-text-1">{tester.email}</span>
            <button type="button" className="adm-btn adm-btn-sm adm-btn-danger adm-press" aria-label={`Remove ${tester.email} from internal testers`} disabled={change.isPending} onClick={() => change.mutate({ id: tester.id })}>{change.isPending && change.variables?.id === tester.id ? 'Removing…' : 'Remove'}</button>
          </li>
        ))}</ul>}
        {testers.hasNextPage && <div className="p-4 sm:px-6"><button type="button" className="adm-btn adm-btn-sm adm-press" disabled={testers.isFetching} onClick={() => testers.fetchNextPage()}>{testers.isFetchingNextPage ? 'Loading…' : 'Load more'}</button></div>}
      </>}
    </section>
  );
}
