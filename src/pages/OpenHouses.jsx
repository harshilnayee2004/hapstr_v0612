import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { useWorkspaceShowcases } from '@/hooks/useWorkspaceData';
import { useAuth } from '@/lib/AuthContext';
import { isDemoLikeShowcase } from '@/lib/realtorPortalData';
import { loginHrefForBuyerLeads } from '@/lib/realtorUploadNav';
import { toast } from '@/components/ui/use-toast';
import OpenHouseManagerCard from '@/components/openhouse/OpenHouseManagerCard';
import LoadError from '@/components/ds/LoadError';

export default function OpenHouses() {
  const { data: showcases = [], isLoading, isError = false, refetch, usingMockData = false } = useWorkspaceShowcases();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const { isGuest } = useAuth();
  const [deletingId, setDeletingId] = useState(null);
  const realShowcases = showcases.filter((s) => !isDemoLikeShowcase(s));

  const handleDelete = async (sc) => {
    if (isGuest) {
      toast({
        title: 'Sign in to manage listings',
        description: 'Guest listings are create-only until you sign in.',
      });
      navigate(loginHrefForBuyerLeads());
      return;
    }
    if (usingMockData) {
      toast({
        title: 'Demo workspace',
        description: 'Create your workspace to manage real listings.',
      });
      return;
    }
    if (deletingId || !confirm(`Delete "${sc.title || 'this listing'}"?`)) return;
    setDeletingId(sc.id);
    const refreshListings = async () => {
      await qc.cancelQueries({ queryKey: ['showcases'] });
      qc.setQueriesData({ queryKey: ['showcases'] }, (rows) => (
        Array.isArray(rows) ? rows.filter((row) => row.id !== sc.id) : rows
      ));
      await qc.invalidateQueries({ queryKey: ['showcases'] });
    };
    try {
      await base44.entities.Showcase.delete(sc.id);
      await refreshListings();
      toast({ title: 'Listing deleted' });
    } catch (err) {
      const status = err?.status || err?.response?.status;
      const alreadyDeleted = status === 404 || (
        !status && err?.message === `Entity Showcase with ID ${sc.id} not found`
      );
      if (alreadyDeleted) {
        await refreshListings();
        toast({ title: 'Listing already removed', description: 'Your listings have been refreshed.' });
      } else {
        toast({
          title: 'Could not delete listing',
          description: err?.message || 'Please try again.',
          variant: 'destructive',
        });
      }
    } finally {
      setDeletingId(null);
    }
  };

  return (
    // Daisy fix: same page frame and title scale as Listings/Buyers (was p-6 + 24px title).
    <div className="mx-auto max-w-6xl space-y-5 px-4 py-5 sm:px-6 md:px-8 md:py-7">
      <div>
        <h1 className="text-[28px] font-bold leading-none tracking-tight text-slate-900">Open houses</h1>
        <p className="mt-1.5 max-w-2xl text-[14px] leading-snug text-slate-500">
          Start an open house for a listing, print the QR code, and watch buyer photos and notes come in live.
        </p>
      </div>

      {isLoading ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3" aria-busy="true" aria-label="Loading open houses">
          {[0, 1, 2].map((i) => (
            <div key={i} className="ds-skel h-[300px] rounded-xl" />
          ))}
        </div>
      ) : isError && !usingMockData ? (
        <LoadError title="Couldn't load your open houses" onRetry={() => refetch?.()} />
      ) : realShowcases.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-border/60 p-12 text-center">
          <p className="text-sm font-medium text-foreground">No listings yet</p>
          <p className="mt-1 text-sm text-muted-foreground">Add a home first, then start an open house for it.</p>
          <button
            type="button"
            onClick={() => navigate('/app/listings?upload=1')}
            className="mt-4 inline-flex min-h-11 items-center rounded-full bg-primary px-5 text-sm font-semibold text-primary-foreground"
          >
            Add a home
          </button>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {realShowcases.map((s) => (
            <OpenHouseManagerCard
              key={s.id}
              showcase={s}
              onDelete={handleDelete}
              isDeleting={deletingId === s.id}
            />
          ))}
        </div>
      )}
    </div>
  );
}