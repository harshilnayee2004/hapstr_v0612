import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Clock, Eye, MessageSquare, Box, ExternalLink, Trash2, Loader2, DoorOpen } from 'lucide-react';
import HapstrLogo from '@/components/brand/HapstrLogo';
import { buyerViewPath } from '@/lib/buyerViewNavigation';
import { openHousePath } from '@/lib/openHouseNavigation';

function formatLastVisited(iso) {
  if (!iso) return '—';
  const date = new Date(iso);
  const now = new Date();
  if (Number.isNaN(date.getTime())) return '—';
  const diffDays = Math.floor((now - date) / (1000 * 60 * 60 * 24));
  // Daisy fix: clock skew / future timestamps used to read "-1 days ago".
  if (diffDays <= 0) return 'Today';
  if (diffDays === 1) return 'Yesterday';
  if (diffDays < 7) return `${diffDays} days ago`;
  return date.toLocaleDateString();
}

export default function SharedPropertyCard({ showcase, buyerLead, onDelete, onOpenWorkspace, isSelected }) {
  const title = showcase?.title || buyerLead?.property_viewed || 'Unknown Property';
  const shareToken = showcase?.share_token;
  const openHouseToken = showcase?.open_house_token;
  const openHouseHref = openHouseToken ? openHousePath(openHouseToken) : null;
  const sourceLink = showcase?.mls_link || null;
  const [removing, setRemoving] = useState(false);
  const canWorkspace = Boolean(showcase?.id)
    && !String(showcase.id).startsWith('collected-')
    && !openHouseToken
    && Boolean(onOpenWorkspace);

  const handleDelete = async () => {
    const sure = window.confirm(`Remove "${title}" from your listings?`);
    if (!sure) return;
    setRemoving(true);
    try {
      await onDelete?.(buyerLead);
    } finally {
      setRemoving(false);
    }
  };

  return (
    <div
      className={`bg-card rounded-xl overflow-hidden flex flex-col transition-all ${
        isSelected ? 'border-2 border-primary shadow-md' : 'border border-border/60'
      }`}
    >
      <div className="relative h-40 overflow-hidden bg-secondary">
        {showcase?.thumbnail_url ? (
          <img src={showcase.thumbnail_url} alt={title} className="w-full h-full object-cover" />
        ) : (
          <div className="flex h-full w-full items-center justify-center bg-[#F6F1EA]">
            <HapstrLogo height={36} variant="ink" />
          </div>
        )}
        {buyerLead?.source && (
          <span className="absolute top-2 left-2 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-black/50 text-white backdrop-blur-sm">
            {buyerLead.source}
          </span>
        )}
      </div>

      <div className="p-4 flex flex-col flex-1 gap-3">
        <div className="min-w-0">
          <h3 className="font-display font-bold text-foreground truncate">{title}</h3>
          {showcase?.address && (
            <p className="text-xs text-muted-foreground truncate mt-0.5">{showcase.address}</p>
          )}
        </div>

        <div className="flex items-center justify-between gap-2">
          {showcase?.price && (
            <p className="text-sm text-primary font-semibold">{showcase.price}</p>
          )}
          <div className="flex items-center gap-3 text-xs text-muted-foreground ml-auto">
            <span className="flex items-center gap-1">
              <Eye className="w-3 h-3" />
              {buyerLead?.number_of_visits || 1} visit{(buyerLead?.number_of_visits || 1) !== 1 ? 's' : ''}
            </span>
            <span className="flex items-center gap-1">
              <Clock className="w-3 h-3" />
              {formatLastVisited(buyerLead?.last_activity)}
            </span>
          </div>
        </div>

        <div className="flex gap-2 mt-auto">
          {openHouseHref && (
            <Link
              to={openHouseHref}
              className="flex-1 flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold bg-primary text-white hover:bg-primary/90 transition-colors"
            >
              <DoorOpen className="w-3.5 h-3.5" />
              Open House
            </Link>
          )}
          {canWorkspace && (
            <button
              type="button"
              onClick={() => onOpenWorkspace(buyerLead)}
              className={`flex-1 flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold transition-colors ${
                isSelected ? 'bg-primary text-white' : 'bg-primary text-white hover:bg-primary/90'
              }`}
            >
              <MessageSquare className="w-3.5 h-3.5" />
              Workspace
            </button>
          )}
          {shareToken && (
            <Link
              to={buyerViewPath(shareToken)}
              className="flex items-center justify-center gap-1.5 px-3 py-2 bg-secondary border border-border/60 text-foreground rounded-lg text-xs font-semibold hover:bg-accent transition-colors"
              title="View 3D tour"
            >
              <Box className="w-3.5 h-3.5" />
              3D
            </Link>
          )}
          {!openHouseHref && !canWorkspace && sourceLink && (
            <a
              href={sourceLink}
              target="_blank"
              rel="noreferrer"
              className="flex-1 flex items-center justify-center gap-1.5 px-3 py-2 bg-secondary border border-border/60 text-foreground rounded-lg text-xs font-semibold hover:bg-accent transition-colors"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              Open Source
            </a>
          )}
          {!openHouseHref && !canWorkspace && !shareToken && !sourceLink && (
            <p className="text-xs text-muted-foreground">Tour unavailable</p>
          )}
        </div>

        {onDelete && (
          <button
            type="button"
            onClick={handleDelete}
            disabled={removing}
            className="flex min-h-[40px] items-center justify-center gap-1.5 w-full px-3 py-2 rounded-lg text-xs font-medium text-slate-500 hover:text-destructive hover:bg-destructive/10 transition-colors disabled:opacity-60"
          >
            {removing ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Trash2 className="w-3.5 h-3.5" />}
            Remove
          </button>
        )}
      </div>
    </div>
  );
}