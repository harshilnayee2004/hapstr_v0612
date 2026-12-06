import { User, Check, Share2 } from 'lucide-react';
import HapstrLogo from '@/components/brand/HapstrLogo';

export function WorkspaceMemberIcons({ count, compact = false }) {
  const total = Math.max(1, count || 1);
  const iconSize = compact ? 'w-3.5 h-3.5' : 'w-5 h-5';
  const userSize = compact ? 'w-2.5 h-2.5' : 'w-3 h-3';

  return (
    <div className={`flex items-center gap-0.5 ${compact ? 'px-1.5 py-1' : 'px-2 py-1.5'} bg-card/95 border-t border-border/30`}>
      {Array.from({ length: total }).map((_, i) => (
        <div
          key={i}
          className={`${iconSize} rounded-full bg-primary/10 border border-primary/30 flex items-center justify-center`}
          title={i === 0 ? 'Buyer' : 'Invited workspace member'}
        >
          <User className={`${userSize} text-primary`} />
        </div>
      ))}
    </div>
  );
}

export default function PropertiesViewedStrip({
  cards = [],
  selectedShowcaseId,
  onSelect,
  emptyMessage = 'No properties viewed yet',
}) {
  if (cards.length === 0) {
    return (
      <div>
        <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider mb-2">
          Properties Viewed (0)
        </p>
        <p className="text-xs text-muted-foreground">{emptyMessage}</p>
      </div>
    );
  }

  return (
    <div>
      <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider mb-2">
        Properties Viewed ({cards.length})
      </p>
      <div
        className="flex gap-2 overflow-x-auto pb-1 -mx-1 px-1"
        style={{ scrollSnapType: 'x mandatory', WebkitOverflowScrolling: 'touch' }}
      >
        {cards.map((card) => {
          const isActive = card.showcaseId === selectedShowcaseId;
          return (
            <button
              key={card.showcaseId || card.id}
              type="button"
              onClick={() => onSelect?.(card.showcaseId)}
              style={{ scrollSnapAlign: 'start', width: '132px', minWidth: '132px' }}
              className={`relative flex-shrink-0 rounded-lg border overflow-hidden text-left transition-all ${
                isActive
                  ? 'border-primary ring-2 ring-primary/50'
                  : 'border-border/50 hover:border-primary/40'
              }`}
            >
              <div className="h-14 bg-secondary overflow-hidden">
                {card.thumbnail ? (
                  <img src={card.thumbnail} alt="" className="w-full h-full object-cover" />
                ) : (
                  <div className="flex h-full w-full items-center justify-center bg-[#F6F1EA]">
                    <HapstrLogo height={20} variant="ink" />
                  </div>
                )}
              </div>
              <WorkspaceMemberIcons count={card.memberCount} compact />
              {isActive && (
                <div className="absolute top-1 right-1 w-4 h-4 rounded-full bg-primary flex items-center justify-center shadow-md">
                  <Check className="w-2.5 h-2.5 text-white" />
                </div>
              )}
              <div className="p-1.5 bg-card">
                <p className="text-[10px] font-semibold text-foreground leading-tight line-clamp-2">{card.title}</p>
                {(card.beds || card.baths) && (
                  <p className="text-[9px] text-muted-foreground mt-0.5">
                    {card.beds ? `${card.beds}BR` : ''}{card.baths ? ` · ${card.baths}BA` : ''}
                  </p>
                )}
                {card.price && <p className="text-[10px] text-primary font-bold mt-0.5">{card.price}</p>}
                {card.source && (
                  <div className="flex items-start gap-1 rounded bg-secondary/60 px-1.5 py-1 mt-1.5" title={`Lead Source: ${card.source}`}>
                    <Share2 className="w-3 h-3 text-primary shrink-0 mt-0.5" />
                    <div className="min-w-0">
                      <p className="text-[8px] text-muted-foreground">Lead Source</p>
                      <p className="text-[9px] font-semibold text-foreground break-words">{card.source}</p>
                    </div>
                  </div>
                )}
                {card.lastSeen && (
                  <p className="text-[8px] text-muted-foreground/60 mt-0.5">Viewed {card.lastSeen}</p>
                )}
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}

export function buildPropertyViewedCard({
  showcaseId,
  id,
  title,
  beds,
  baths,
  price,
  thumbnail,
  lastActivity,
  source,
  memberCount = 1,
}) {
  const diffH = lastActivity
    ? Math.floor((Date.now() - new Date(lastActivity)) / 3600000)
    : null;
  const lastSeen = diffH !== null
    ? (diffH < 1 ? 'Just now' : diffH < 24 ? `${diffH}h ago` : `${Math.floor(diffH / 24)}d ago`)
    : null;

  return {
    showcaseId,
    id,
    title,
    beds,
    baths,
    price,
    thumbnail,
    lastSeen,
    source,
    memberCount,
  };
}