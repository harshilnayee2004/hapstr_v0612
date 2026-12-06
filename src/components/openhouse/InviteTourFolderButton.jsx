import { useState } from 'react';
import { Loader2, Users } from 'lucide-react';
import { base44 } from '@/api/base44Client';
import { toast } from '@/components/ui/use-toast';
import OpenHouseInviteModal from '@/components/openhouse/OpenHouseInviteModal';

export default function InviteTourFolderButton({ tour }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(false);
  const [context, setContext] = useState(null);

  const openInvite = async () => {
    setLoading(true);
    try {
      const houses = await base44.entities.OpenHouse.filter(
        { share_token: tour.open_house_token },
        { limit: 1 },
      );
      const openHouse = houses?.items?.[0] || houses?.[0];
      if (!openHouse) throw new Error('This open house is no longer available.');
      const listings = openHouse.showcase_id
        ? await base44.entities.Showcase.filter({ id: openHouse.showcase_id }, { limit: 1 })
        : { items: [] };
      const showcase = listings?.items?.[0] || listings?.[0] || null;
      const signedIn = await base44.auth.isAuthenticated();
      setUser(signedIn ? await base44.auth.me() : null);
      setContext({ openHouse, showcase });
    } catch (error) {
      toast({ title: 'Could not open invite', description: error.message, variant: 'destructive' });
    } finally {
      setLoading(false);
    }
  };

  const finish = () => {
    setContext(null);
  };

  return (
    <>
      <button
        type="button"
        onClick={openInvite}
        disabled={loading}
        aria-label={`Invite family to ${tour.address || tour.title || 'tour folder'}`}
        title="Invite family & discuss"
        className="inline-flex min-h-11 flex-1 items-center justify-center gap-1.5 rounded-xl border border-[#E4DCD2] bg-white px-3 text-xs font-semibold text-[#1A1A2E] transition-colors hover:bg-[#F6F1EA] disabled:opacity-50"
      >
        {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Users className="h-4 w-4" />}
        Invite
      </button>
      {context ? (
        <OpenHouseInviteModal
          open
          openHouse={context.openHouse}
          showcase={context.showcase}
          user={user}
          buyerName={user?.full_name || ''}
          onClose={finish}
          onSent={finish}
        />
      ) : null}
    </>
  );
}
