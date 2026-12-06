import { Link, useSearchParams } from 'react-router-dom';
import { UserPlus, Heart, Download, ArrowLeft, Map, Images } from 'lucide-react';
import HapstrLogo from '@/components/brand/HapstrLogo';
import BuyerProfileMenu from '../../showcase/BuyerProfileMenu';
import { cleanListingText, formatCurrency, listingDisplayTitle, parseListingPrice } from '@/lib/listingDetails';

function listingMeta(showcase) {
  const bits = [];
  const price = formatCurrency(parseListingPrice(showcase?.price)) || cleanListingText(showcase?.price);
  if (price) bits.push(price);

  const beds = showcase?.beds ?? showcase?.bedrooms;
  const baths = showcase?.baths ?? showcase?.bathrooms;
  if (beds != null && beds !== '' && Number(beds) > 0) {
    bits.push(`${Number(beds)} bd`);
  }
  if (baths != null && baths !== '' && Number(baths) > 0) {
    bits.push(`${Number(baths)} ba`);
  }

  const sqft = showcase?.sqft ?? showcase?.square_feet;
  if (sqft != null && sqft !== '' && Number(sqft) > 0) {
    bits.push(`${Number(sqft).toLocaleString()} sqft`);
  }

  return bits;
}

export default function BuyerWorkspaceHeader({
  showcase,
  currentUser,
  saved,
  onInvite,
  onSave,
  onExport,
  show3D = false,
  has3D = false,
  onToggle3D,
}) {
  const [searchParams] = useSearchParams();
  const fromMap = searchParams.get('from') === 'map';
  const headline = listingDisplayTitle(showcase, 'Property workspace');
  const meta = listingMeta(showcase);

  return (
    <header className="flex shrink-0 items-center gap-4 border-b border-border/60 bg-card px-5 py-3">
      <div className="flex shrink-0 items-center gap-2">
        {fromMap && (
          <Link
            to="/my-properties/map"
            className="flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <Map className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">3D Map</span>
          </Link>
        )}
        <Link to="/buyer-open-house" title="Back to home">
          <HapstrLogo height={34} variant="pink" />
        </Link>
      </div>

      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-semibold text-foreground">{headline}</p>
        {meta.length > 0 ? (
          <p className="mt-0.5 truncate text-[11px] font-medium tabular-nums text-muted-foreground">
            {meta.join(' · ')}
          </p>
        ) : null}
      </div>

      <div className="flex shrink-0 items-center gap-2">
        {has3D && onToggle3D && (
          <button
            type="button"
            onClick={onToggle3D}
            className={`flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold transition-colors ${
              show3D
                ? 'border border-border text-foreground hover:bg-secondary'
                : 'bg-primary text-white shadow-sm hover:bg-primary/90'
            }`}
          >
            {show3D ? <Images className="h-3.5 w-3.5" /> : <Map className="h-3.5 w-3.5" />}
            {show3D ? 'Back to photos' : 'See 3D'}
          </button>
        )}
        {onInvite && (
          <button
            type="button"
            onClick={onInvite}
            className="hidden items-center gap-1.5 rounded-full border border-border px-3 py-1.5 text-xs font-semibold text-foreground transition-colors hover:bg-secondary sm:flex"
          >
            <UserPlus className="h-3.5 w-3.5" />
            Invite
          </button>
        )}
        <button
          type="button"
          onClick={onSave}
          className={`flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors ${
            saved
              ? 'border-primary bg-primary/10 text-primary'
              : 'border-border text-foreground hover:bg-secondary'
          }`}
        >
          <Heart className={`h-3.5 w-3.5 ${saved ? 'fill-primary' : ''}`} />
          Save
        </button>
        <button
          type="button"
          onClick={onExport}
          className="flex items-center gap-1.5 rounded-full bg-primary px-3.5 py-1.5 text-xs font-semibold text-white shadow-sm transition-colors hover:bg-primary/90"
        >
          <Download className="h-3.5 w-3.5" />
          Export
        </button>
        <BuyerProfileMenu
          variant="light"
          dashboardHref="/my-properties/map"
          showPortalSwitch
          user={currentUser}
        />
      </div>
    </header>
  );
}
