import { useEffect, useRef, useState } from 'react';
import { Pencil, Trash2, BarChart2, Share2, Map } from 'lucide-react';
import HapstrLogo from '@/components/brand/HapstrLogo';
import { cleanListingText, listingDisplayTitle } from '@/lib/listingDetails';
import { computeDaysOnMarket } from '@/lib/listingMarket';
import { displayablePhotoUrl, ensureListingCoverUrl, resolveListingCoverUrl } from '@/lib/propertyPhotos';

export default function ListingTableRow({ sc, onAnalytics, onEdit, onDelete, onShare, onMap, onOpenHouse, openHouse, isDeleting, openHouseLoading }) {
  const storedCover = displayablePhotoUrl(resolveListingCoverUrl(sc));
  const [coverUrl, setCoverUrl] = useState(storedCover);
  const [resolvingCover, setResolvingCover] = useState(false);
  const [coverFailed, setCoverFailed] = useState(false);
  const fallbackTried = useRef(false);

  useEffect(() => {
    setCoverUrl(storedCover);
    setCoverFailed(false);
    setResolvingCover(false);
    fallbackTried.current = false;
  }, [sc.id, storedCover]);

  // Saved cover can be a dead scraped URL — pull a working listing photo instead.
  const handleCoverError = async () => {
    if (fallbackTried.current) {
      setCoverFailed(true);
      return;
    }
    fallbackTried.current = true;
    setResolvingCover(true);
    try {
      const next = displayablePhotoUrl(await ensureListingCoverUrl(sc, { skipStored: true }));
      if (next) setCoverUrl(next);
      else setCoverFailed(true);
    } catch {
      setCoverFailed(true);
    } finally {
      setResolvingCover(false);
    }
  };

  const { days: daysOnMarket } = computeDaysOnMarket(sc);
  const headline = listingDisplayTitle(sc);
  const address = cleanListingText(sc.address);
  const price = cleanListingText(sc.price);
  const showAddress = address && address !== headline;

  const lastUpdated = sc.updated_date
    ? new Date(sc.updated_date).toLocaleDateString()
    : '—';

  const dateAdded = sc.created_date
    ? new Date(sc.created_date).toLocaleDateString()
    : '—';

    return (
    <tr className="border-b border-border/40 hover:bg-secondary/30 transition-colors group">
      {/* Cover Photo */}
      <td className="px-3 py-2.5 w-14">
        <button onClick={() => onAnalytics(sc)} className="block w-10 h-10 rounded-lg overflow-hidden bg-secondary shrink-0 border border-border/40 hover:ring-2 hover:ring-primary/50 transition-all">
          {coverUrl && !coverFailed
            ? (
              <img
                src={coverUrl}
                alt=""
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
                onError={handleCoverError}
              />
            )
            : resolvingCover
              ? <div className="h-full w-full animate-pulse bg-secondary" />
              : (
                <div className="flex h-full w-full items-center justify-center bg-[#F6F1EA]">
                  <HapstrLogo height={16} variant="ink" />
                </div>
              )
          }
        </button>
      </td>

      {/* Title */}
      <td className="px-3 py-2.5 min-w-[200px]">
        <button onClick={() => onAnalytics(sc)} className="text-left group/title">
          <p className="text-sm font-semibold text-foreground truncate max-w-[260px] group-hover/title:text-primary transition-colors">{headline}</p>
          {showAddress ? <p className="text-xs text-muted-foreground truncate max-w-[260px]">{address}</p> : null}
          {price ? <p className="text-xs text-primary font-bold">{price}</p> : null}
        </button>
      </td>

      {/* Date Added */}
      <td className="px-3 py-2.5 text-xs text-muted-foreground whitespace-nowrap">{dateAdded}</td>

      {/* Last Update */}
      <td className="px-3 py-2.5 text-xs text-muted-foreground whitespace-nowrap">{lastUpdated}</td>

      {/* Days on Market */}
      <td className="px-3 py-2.5 text-xs whitespace-nowrap">
        {daysOnMarket != null ? (
          <div>
            <div className={`font-bold text-sm ${daysOnMarket > 60 ? 'text-red-400' : daysOnMarket > 30 ? 'text-yellow-400' : 'text-green-400'}`}>
              {daysOnMarket} days
            </div>
            <div className="text-[10px] text-muted-foreground mt-0.5">On HapSTR</div>
          </div>
        ) : (
          <span className="text-muted-foreground">—</span>
        )}
      </td>




      {/* Open House */}
      <td className="px-3 py-2.5 text-center">
        <button
          type="button"
          onClick={() => onOpenHouse?.(sc)}
          disabled={openHouseLoading}
          className="inline-flex items-center text-[10px] font-semibold transition-colors disabled:opacity-50"
          title={openHouse?.status === 'active'
            ? 'Open house is live — manage'
            : openHouse?.status === 'ended'
              ? 'Open house ended — restart'
              : 'Start an open house'}
        >
          {openHouse?.status === 'active' || openHouse?.status === 'ended' ? (
            <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full ${
              openHouse.status === 'active'
                ? 'bg-emerald-500/15 text-emerald-400'
                : 'bg-amber-500/15 text-amber-400'
            }`}>
              <span className="w-1.5 h-1.5 rounded-full bg-current" />
              {openHouse.status === 'active' ? 'Live' : 'Ended'}
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-secondary text-muted-foreground hover:bg-primary/10 hover:text-primary">
              <span className="w-1.5 h-1.5 rounded-full bg-current" />
              Not started
            </span>
          )}
        </button>
      </td>

      {/* 3D Map */}
      <td className="px-3 py-2.5 text-center">
        <button
          onClick={() => onMap(sc)}
          disabled={!sc.lat || !sc.lng}
          className={`inline-flex p-1.5 rounded-lg transition-colors ${
            sc.lat && sc.lng
              ? 'text-blue-400 hover:text-blue-300 hover:bg-blue-500/10'
              : 'text-muted-foreground/30 cursor-default'
          }`}
          title={sc.lat && sc.lng ? 'Open 3D Map' : 'No map coordinates'}
        >
          <Map className="w-3.5 h-3.5" />
        </button>
      </td>

      {/* Analytics */}
      <td className="px-3 py-2.5 text-center">
        <button onClick={() => onAnalytics(sc)}
          className="text-muted-foreground hover:text-primary transition-colors" title="Analytics">
          <BarChart2 className="w-3.5 h-3.5 inline" />
        </button>
      </td>

      {/* Actions */}
      <td className="px-3 py-2.5">
        <div className="flex items-center gap-1">
          <button onClick={() => onShare(sc)}
            className="p-1.5 rounded-lg text-muted-foreground hover:text-primary hover:bg-primary/10 transition-colors" title="Share">
            <Share2 className="w-3.5 h-3.5" />
          </button>
          <button onClick={() => onEdit(sc)}
            className="p-1.5 rounded-lg text-muted-foreground hover:text-primary hover:bg-primary/10 transition-colors" title="Edit">
            <Pencil className="w-3.5 h-3.5" />
          </button>
          <button onClick={() => onDelete(sc)} disabled={isDeleting}
            className="p-1.5 rounded-lg text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-colors disabled:opacity-50" title="Delete">
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>
      </td>
    </tr>
  );
}