import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import {
  CreditCard,
  ExternalLink,
  Lock,
  Star,
  Box,
  Eye,
  Compass,
} from 'lucide-react';
import {
  buildListingPlatformTabs,
  buildSavedListingCards,
  filterShowcasesByPlatform,
  getRealtorOtherListings,
  loadBuyerCardWallet,
  syncWalletFromBuyerLeads,
  updateListingCardEntry,
} from '@/lib/buyerBusinessCardWallet';
import { buyerViewPath } from '@/lib/buyerViewNavigation';

function dedupeByShowcase(leads) {
  const byShowcase = new Map();
  for (const lead of leads) {
    if (!lead.showcase_id || byShowcase.has(lead.showcase_id)) continue;
    byShowcase.set(lead.showcase_id, lead);
  }
  return Array.from(byShowcase.values());
}

function formatSavedWhen(iso) {
  if (!iso) return '';
  const date = new Date(iso);
  const now = new Date();
  const diffDays = Math.floor((now - date) / (1000 * 60 * 60 * 24));
  if (diffDays <= 0) return 'Today';
  if (diffDays === 1) return 'Yesterday';
  if (diffDays < 7) return `${diffDays} days ago`;
  return date.toLocaleDateString();
}

function StarRating({ value, onChange }) {
  return (
    <div className="flex items-center gap-1">
      {Array.from({ length: 5 }).map((_, index) => {
        const score = index + 1;
        const active = score <= value;
        return (
          <button
            key={score}
            type="button"
            aria-label={`Rate ${score} star${score === 1 ? '' : 's'}`}
            onClick={() => onChange(score === value ? 0 : score)}
            className="p-0.5 rounded-md transition-colors hover:bg-secondary/60"
          >
            <Star
              className={`w-5 h-5 ${active ? 'text-amber-400 fill-amber-400' : 'text-muted-foreground/40'}`}
            />
          </button>
        );
      })}
    </div>
  );
}

function SavedListingCardTile({
  card,
  active,
  onSelect,
  onRatingChange,
  onNotesChange,
}) {
  const notePreview = card.notes?.trim();

  return (
    <div
      className={`rounded-2xl border text-left overflow-hidden transition-all ${
        active
          ? 'border-primary/50 bg-primary/5 shadow-md ring-1 ring-primary/20'
          : 'border-border/60 bg-card hover:border-primary/30 hover:shadow-sm'
      }`}
    >
      <button type="button" onClick={() => onSelect(card.showcaseId)} className="w-full text-left">
        <div className="relative">
          <div className="bg-white border-b border-border/40 p-2">
            <img
              src={card.businessCardUrl}
              alt={`${card.realtorName} business card`}
              className="w-full h-20 object-contain"
            />
          </div>
          {card.listing.thumbnail_url && (
            <img
              src={card.listing.thumbnail_url}
              alt=""
              className="absolute bottom-2 right-2 w-10 h-10 rounded-lg object-cover border-2 border-white shadow"
            />
          )}
        </div>
        <div className="p-3 space-y-1.5">
          <p className="text-sm font-semibold text-foreground truncate">{card.realtorName}</p>
          <p className="text-[11px] text-muted-foreground truncate">{card.listingTitle}</p>
          <div className="flex items-center justify-between gap-2 pt-1">
            <span className="text-[10px] font-medium text-primary bg-primary/10 px-2 py-0.5 rounded-full truncate">
              {card.source}
            </span>
            <span className="text-[10px] text-muted-foreground shrink-0">
              {formatSavedWhen(card.lastSeenAt || card.savedAt)}
            </span>
          </div>
        </div>
      </button>

      <div
        className="px-3 pb-3 space-y-2 border-t border-border/40"
        onClick={(event) => event.stopPropagation()}
      >
        <div>
          <p className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wide">
            Your rating
          </p>
          <p className="text-[10px] text-muted-foreground mt-0.5">Private to you on this card</p>
          <div className="mt-1.5">
            <StarRating
              value={card.rating || 0}
              onChange={(rating) => onRatingChange(card.showcaseId, rating)}
            />
          </div>
        </div>

        <div>
          <p className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wide">
            Private notes
          </p>
          <p className="text-[10px] text-muted-foreground mt-0.5">
            For this listing card only
          </p>
          {active ? (
            <textarea
              value={card.notes || ''}
              onChange={(event) => onNotesChange(card.showcaseId, event.target.value)}
              placeholder="Loved their follow-up on this property. Ask about off-market options..."
              rows={3}
              className="mt-1.5 w-full rounded-xl border border-border/60 bg-secondary/20 px-2.5 py-2 text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/40 resize-y min-h-[72px]"
            />
          ) : notePreview ? (
            <p className="mt-1.5 text-[11px] text-muted-foreground line-clamp-2 leading-snug">
              {notePreview}
            </p>
          ) : (
            <p className="mt-1.5 text-[11px] text-muted-foreground/60 italic">
              Select to add notes
            </p>
          )}
        </div>
      </div>
    </div>
  );
}

function ListingRow({ showcase, badge }) {
  return (
    <div className="rounded-xl border border-border/60 bg-secondary/10 overflow-hidden">
      <div className="flex items-start gap-3 p-3">
        {showcase.thumbnail_url ? (
          <img src={showcase.thumbnail_url} alt="" className="w-16 h-16 rounded-lg object-cover shrink-0" />
        ) : (
          <div className="w-16 h-16 rounded-lg bg-secondary shrink-0" />
        )}
        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <p className="text-sm font-medium text-foreground truncate">{showcase.title}</p>
              <p className="text-xs text-muted-foreground truncate mt-0.5">{showcase.address}</p>
            </div>
            {showcase.price && (
              <p className="text-xs font-semibold text-primary shrink-0">{showcase.price}</p>
            )}
          </div>
          <div className="flex flex-wrap gap-1.5 mt-2">
            {badge && (
              <span className="inline-flex px-2 py-0.5 rounded-full bg-primary/10 text-[10px] font-medium text-primary">
                {badge}
              </span>
            )}
            <span className="inline-flex px-2 py-0.5 rounded-full bg-secondary text-[10px] font-medium text-muted-foreground">
              {showcase.platform}
            </span>
          </div>
        </div>
      </div>
      <div className="flex gap-2 px-3 pb-3">
        {showcase.share_token && (
          <Link
            to={buyerViewPath(showcase.share_token, { from: 'cards' })}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-primary text-white text-[11px] font-semibold hover:bg-primary/90 transition-colors"
          >
            <Box className="w-3.5 h-3.5" />
            Open Buyer View
          </Link>
        )}
        {showcase.mls_link && (
          <a
            href={showcase.mls_link}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-secondary border border-border/60 text-foreground text-[11px] font-semibold hover:bg-accent transition-colors"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            View on {showcase.platform}
          </a>
        )}
      </div>
    </div>
  );
}

export default function BuyerBusinessCards() {
  const [activeShowcaseId, setActiveShowcaseId] = useState(null);
  const [exploreTab, setExploreTab] = useState('all');
  const [wallet, setWallet] = useState({ byListing: {} });

  const { data: user } = useQuery({
    queryKey: ['current-user'],
    queryFn: () => base44.auth.me(),
  });

  const { data: buyerLeads = [] } = useQuery({
    queryKey: ['buyer-card-wallet-leads', user?.email],
    queryFn: () => base44.entities.BuyerLead.filter({ email: user.email }, '-last_activity', 100),
    enabled: !!user?.email,
  });

  const uniqueLeads = useMemo(() => dedupeByShowcase(buyerLeads), [buyerLeads]);
  const showcaseIds = useMemo(() => uniqueLeads.map((lead) => lead.showcase_id), [uniqueLeads]);

  const { data: showcases = [] } = useQuery({
    queryKey: ['buyer-card-wallet-showcases', showcaseIds.join(',')],
    queryFn: () => base44.entities.Showcase.list('-created_date', 500),
    enabled: showcaseIds.length > 0,
  });

  const { data: allShowcases = [] } = useQuery({
    queryKey: ['buyer-card-all-showcases'],
    queryFn: () => base44.entities.Showcase.list('-created_date', 500),
    enabled: !!user?.email,
  });

  const buyerShowcases = useMemo(
    () => showcases.filter((showcase) => showcaseIds.includes(showcase.id)),
    [showcases, showcaseIds],
  );

  const mergedShowcases = useMemo(() => {
    const byId = new Map();
    [...allShowcases, ...buyerShowcases].forEach((showcase) => {
      if (showcase?.id) byId.set(showcase.id, showcase);
    });
    return Array.from(byId.values());
  }, [allShowcases, buyerShowcases]);

  useEffect(() => {
    if (!user) return;
    const synced = syncWalletFromBuyerLeads(user, uniqueLeads, buyerShowcases, loadBuyerCardWallet(user));
    setWallet(synced);
  }, [user, uniqueLeads, buyerShowcases]);

  const savedCards = useMemo(
    () => buildSavedListingCards(wallet, mergedShowcases, uniqueLeads),
    [wallet, mergedShowcases, uniqueLeads],
  );

  useEffect(() => {
    if (savedCards.length === 0) {
      setActiveShowcaseId(null);
      return;
    }
    if (!savedCards.some((card) => card.showcaseId === activeShowcaseId)) {
      setActiveShowcaseId(savedCards[0].showcaseId);
    }
  }, [savedCards, activeShowcaseId]);

  const activeCard = savedCards.find((card) => card.showcaseId === activeShowcaseId) || null;

  const viewedShowcaseIds = useMemo(
    () => new Set(savedCards.map((card) => card.showcaseId)),
    [savedCards],
  );

  const realtorViewedListings = useMemo(() => {
    if (!activeCard) return [];
    return savedCards
      .filter((card) => card.realtorId === activeCard.realtorId)
      .map((card) => card.listing);
  }, [activeCard, savedCards]);

  const otherRealtorListings = useMemo(() => {
    if (!activeCard) return [];
    return getRealtorOtherListings(activeCard.realtorId, mergedShowcases, viewedShowcaseIds);
  }, [activeCard, mergedShowcases, viewedShowcaseIds]);

  const exploreTabs = useMemo(
    () => buildListingPlatformTabs(otherRealtorListings),
    [otherRealtorListings],
  );

  const filteredExploreListings = useMemo(
    () => filterShowcasesByPlatform(otherRealtorListings, exploreTab),
    [otherRealtorListings, exploreTab],
  );

  useEffect(() => {
    setExploreTab('all');
  }, [activeShowcaseId]);

  const handleRatingChange = (showcaseId, rating) => {
    if (!user || !showcaseId) return;
    setWallet(updateListingCardEntry(user, showcaseId, { rating }));
  };

  const handleNotesChange = (showcaseId, notes) => {
    if (!user || !showcaseId) return;
    setWallet(updateListingCardEntry(user, showcaseId, { notes }));
  };

  return (
    <div className="h-full min-h-0 flex flex-col w-full max-w-4xl mx-auto">
      <div className="p-4 border-b border-border/60 shrink-0 space-y-3">
        <div>
          <h1 className="font-display text-lg font-bold text-foreground">Business cards</h1>
          <p className="text-xs text-muted-foreground mt-0.5">
            One card saved for every shared listing or social link you open
          </p>
        </div>

        <div className="flex items-center gap-2 rounded-xl border border-border/60 bg-secondary/20 px-3 py-2">
          <Lock className="w-3.5 h-3.5 text-primary shrink-0" />
          <p className="text-[11px] text-muted-foreground leading-snug">
            E-business cards auto-save when you view a listing. Each card keeps its own private rating and notes.
          </p>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-5 min-h-0">
        {savedCards.length === 0 ? (
          <div className="text-center py-16 px-4">
            <CreditCard className="w-8 h-8 mx-auto mb-2 text-muted-foreground/30" />
            <p className="text-sm text-muted-foreground">No business cards yet.</p>
            <p className="text-xs text-muted-foreground/70 mt-1 max-w-sm mx-auto">
              Open a listing shared by an agent or from their social media — their business card saves here automatically.
            </p>
          </div>
        ) : (
          <>
            <div>
              <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-3">
                {savedCards.length} saved card{savedCards.length === 1 ? '' : 's'}
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {savedCards.map((card) => (
                  <SavedListingCardTile
                    key={card.showcaseId}
                    card={card}
                    active={activeShowcaseId === card.showcaseId}
                    onSelect={setActiveShowcaseId}
                    onRatingChange={handleRatingChange}
                    onNotesChange={handleNotesChange}
                  />
                ))}
              </div>
            </div>

            {activeCard && (
              <div className="space-y-4 pt-2 border-t border-border/60">
                <div className="flex items-start gap-4">
                  <div className="w-32 rounded-xl overflow-hidden bg-white border border-border/60 shrink-0">
                    <img
                      src={activeCard.businessCardUrl}
                      alt={`${activeCard.realtorName} business card`}
                      className="w-full h-24 object-contain"
                    />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold text-foreground">{activeCard.realtorName}</p>
                    <p className="text-sm text-muted-foreground mt-0.5">{activeCard.locationLabel}</p>
                    <p className="text-xs text-muted-foreground mt-1">
                      Saved via {activeCard.source} · {formatSavedWhen(activeCard.lastSeenAt || activeCard.savedAt)}
                    </p>
                  </div>
                  <a
                    href={activeCard.businessCardUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 rounded-full bg-secondary/60 px-2.5 py-1 text-[10px] font-medium text-muted-foreground shrink-0 hover:bg-secondary transition-colors"
                  >
                    <ExternalLink className="w-3 h-3" />
                    Full card
                  </a>
                </div>

                <div className="rounded-2xl border border-border/60 bg-card p-4 space-y-3">
                  <div className="flex items-center gap-2">
                    <Eye className="w-4 h-4 text-primary shrink-0" />
                    <div>
                      <p className="text-sm font-semibold text-foreground">Listings you&apos;ve seen</p>
                      <p className="text-xs text-muted-foreground mt-0.5">
                        Associated with this business card from {activeCard.realtorName}
                      </p>
                    </div>
                  </div>
                  <div className="space-y-2">
                    {realtorViewedListings.map((listing) => (
                      <ListingRow
                        key={listing.id}
                        showcase={listing}
                        badge={listing.id === activeCard.showcaseId ? 'This card' : 'Also viewed'}
                      />
                    ))}
                  </div>
                </div>

                <div className="rounded-2xl border border-border/60 bg-card p-4 space-y-3">
                  <div className="flex items-center gap-2">
                    <Compass className="w-4 h-4 text-primary shrink-0" />
                    <div>
                      <p className="text-sm font-semibold text-foreground">Explore more from this realtor</p>
                      <p className="text-xs text-muted-foreground mt-0.5">
                        Other listings {activeCard.realtorName} has that you haven&apos;t opened yet
                      </p>
                    </div>
                  </div>

                  {otherRealtorListings.length === 0 ? (
                    <p className="text-sm text-muted-foreground py-4 text-center">
                      You&apos;ve seen all of this realtor&apos;s listings available to you.
                    </p>
                  ) : (
                    <>
                      <div className="flex flex-wrap gap-1.5">
                        {exploreTabs.map((tab) => (
                          <button
                            key={tab.id}
                            type="button"
                            onClick={() => setExploreTab(tab.id)}
                            className={`px-3 py-1.5 rounded-full text-xs font-medium transition-colors ${
                              exploreTab === tab.id
                                ? 'bg-primary/15 text-primary border border-primary/30'
                                : 'bg-secondary/60 text-muted-foreground hover:text-foreground border border-transparent'
                            }`}
                          >
                            {tab.label}
                            <span className="ml-1 text-[10px] opacity-70">{tab.count}</span>
                          </button>
                        ))}
                      </div>
                      <div className="space-y-2">
                        {filteredExploreListings.map((listing) => (
                          <ListingRow key={listing.id} showcase={listing} badge="New to you" />
                        ))}
                      </div>
                    </>
                  )}
                </div>

              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
