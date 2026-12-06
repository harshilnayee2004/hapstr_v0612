import { useState } from 'react';
import { createPortal } from 'react-dom';
import { Users } from 'lucide-react';
import OpenHouseInviteModal from '@/components/openhouse/OpenHouseInviteModal';

export default function InviteTourItemButton({ item, albumAccessToken = null }) {
  const [open, setOpen] = useState(false);
  if (!item?.id || item._is_listing_placeholder) return null;
  return (
    <>
      <button type="button" aria-label="Invite someone to view only this item"
        title="Invite to this item" onClick={(e) => { e.preventDefault(); e.stopPropagation(); setOpen(true); }}
        className="inline-flex items-center gap-1.5 rounded-full border border-border bg-secondary px-3 py-2 text-xs font-semibold text-secondary-foreground">
        <Users className="h-4 w-4" /> Invite
      </button>
      {open && createPortal(<div onClick={(e) => e.stopPropagation()}>
        <OpenHouseInviteModal open item={item} albumAccessToken={albumAccessToken}
          onClose={() => setOpen(false)} onSent={() => setOpen(false)} />
      </div>, document.body)}
    </>
  );
}