import { Link } from 'react-router-dom';
import { MessageCircle } from 'lucide-react';

/**
 * Opens the host-realtor Message thread for this toured home.
 * Only falls back to tour-folder "invite your realtor" when there is no host listing.
 */
export default function FolderMessageButton({ tour }) {
  if (!tour?.album_id && !tour?.showcase_id) return null;

  const hasHostListing = Boolean(tour?.showcase_id);
  const to = hasHostListing
    ? `/my-properties/messages?showcase=${encodeURIComponent(tour.showcase_id)}`
    : `/tour-chat/${encodeURIComponent(tour.album_id)}?inviteRealtor=1`;

  return (
    <Link
      to={to}
      state={{ backTo: window.location.pathname + window.location.search }}
      aria-label={`Message about ${tour.address || tour.title || 'this folder'}`}
      className="inline-flex min-h-11 flex-1 items-center justify-center gap-1.5 rounded-xl border border-[#E4DCD2] bg-white px-3 text-xs font-semibold text-[#1A1A2E] transition-colors hover:bg-[#F6F1EA]"
    >
      <MessageCircle className="h-4 w-4" />
      Message
    </Link>
  );
}
