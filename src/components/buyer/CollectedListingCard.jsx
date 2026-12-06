import { ArrowLeftRight, Box, Calculator, CalendarPlus, ExternalLink, Loader2, Mail, MapPin, MessageSquare, Trash2 } from 'lucide-react';
import { formatEventChip } from '@/lib/openHouseEvents';
import { VISIT_STATUSES, visitStatusMeta } from '@/lib/buyerCollectVisit';

function initials(name) {
  const parts = String(name || '').trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return '?';
  return (parts[0][0] + (parts[1]?.[0] || '')).toUpperCase();
}

export default function CollectedListingCard({
  item,
  onRemove,
  onStatusChange,
  onPlanVisit,
  onBuyerView,
  onAffordability,
  onMortgageCompare,
  onSaveOpenHouseDate,
  savingEventId,
  starting,
}) {
  const status = visitStatusMeta(item.visit_status);

  const hasAgent = Boolean(item.realtor_name || item.realtor_email || item.realtor_phone);
  const digits = item.realtor_phone ? String(item.realtor_phone).replace(/[^\d+]/g, '') : '';
  const smsBody = `Hi ${item.realtor_name || 'there'}, I'm interested in ${item.title || 'your listing'}${item.address ? ` at ${item.address}` : ''}. Is it still available?`;
  const contactHref = digits
    ? `sms:${digits}?&body=${encodeURIComponent(smsBody)}`
    : item.realtor_email
      ? `mailto:${item.realtor_email}?subject=${encodeURIComponent(`Inquiry: ${item.title || 'listing'}`)}&body=${encodeURIComponent(smsBody)}`
      : null;
  const contactLabel = digits ? 'Text agent' : 'Email agent';
  const ContactIcon = digits ? MessageSquare : Mail;

  return (
    <div className="rounded-2xl border border-border/60 bg-card overflow-hidden flex flex-col">
      {/* Agent business card — leads every parsed listing */}
      {hasAgent ? (
        <div className="px-4 pt-4 pb-3 border-b border-border/50">
          <div className="flex items-center gap-3">
            {item.realtor_photo_url ? (
              <img
                src={item.realtor_photo_url}
                alt={item.realtor_name || 'Listing agent'}
                className="w-11 h-11 rounded-full object-cover border border-border/60 shrink-0"
                loading="lazy"
                onError={(e) => { e.currentTarget.style.display = 'none'; }}
              />
            ) : (
              <div className="w-11 h-11 rounded-full bg-primary/10 text-primary flex items-center justify-center text-sm font-bold shrink-0">
                {initials(item.realtor_name)}
              </div>
            )}
            <div className="min-w-0 flex-1">
              <p className="text-[10px] uppercase tracking-wider text-muted-foreground font-semibold">Listing agent</p>
              <p className="text-sm font-semibold text-foreground truncate">
                {item.realtor_name || 'Agent'}
              </p>
              {item.realtor_license_info ? (
                <p className="text-[11px] text-muted-foreground truncate">{item.realtor_license_info}</p>
              ) : null}
            </div>
            <button
              type="button"
              onClick={() => onRemove(item.id)}
              className="p-1.5 rounded-lg text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-colors shrink-0"
              title="Remove"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </div>
          {contactHref ? (
            <a
              href={contactHref}
              className="mt-3 w-full inline-flex items-center justify-center gap-1.5 rounded-xl bg-primary text-white text-xs font-semibold py-2 hover:bg-primary/90 transition-colors"
            >
              <ContactIcon className="w-3.5 h-3.5" />
              {contactLabel}
            </a>
          ) : null}
        </div>
      ) : null}

      {/* Clickable property headline — opens the source listing */}
      <a href={item.url} target="_blank" rel="noreferrer" className="block group">
        {item.image_url ? (
          <div className="relative h-40 w-full bg-secondary/30">
            <img
              src={item.image_url}
              alt={item.title}
              className="w-full h-full object-cover"
              loading="lazy"
              onError={(e) => { e.currentTarget.style.display = 'none'; }}
            />
            <span className="absolute top-2 left-2 inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-black/55 text-white text-[10px] font-semibold backdrop-blur">
              <span className={`w-1.5 h-1.5 rounded-full ${status.dot}`} />
              {status.label}
            </span>
            <span className="absolute top-2 right-2 inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-black/55 text-white text-[10px] font-semibold backdrop-blur opacity-0 group-hover:opacity-100 transition-opacity">
              <ExternalLink className="w-3 h-3" />
              View
            </span>
          </div>
        ) : (
          <div className="h-24 w-full bg-secondary/30 flex items-center justify-center text-muted-foreground/40">
            <MapPin className="w-6 h-6" />
          </div>
        )}
      </a>

      <div className="px-4 pb-4 space-y-3 flex-1 flex flex-col">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <p className="text-sm font-semibold text-foreground truncate">
              <a href={item.url} target="_blank" rel="noreferrer" className="hover:text-primary transition-colors">
                {item.title}
              </a>
            </p>
            <p className="text-[11px] text-muted-foreground truncate">
              {item.source}
              {item.source_type ? ` · ${item.source_type.replaceAll('_', ' ')}` : ''}
            </p>
          </div>
          {!hasAgent ? (
            <button
              type="button"
              onClick={() => onRemove(item.id)}
              className="p-1.5 rounded-lg text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-colors shrink-0"
              title="Remove"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          ) : null}
        </div>

        {item.address ? <p className="text-xs text-muted-foreground line-clamp-2">{item.address}</p> : null}
        {item.notes ? <p className="text-xs text-foreground/80 line-clamp-2">{item.notes}</p> : null}

        <div className="flex flex-wrap items-center gap-2 text-[11px]">
          {item.price ? <span className="px-2 py-0.5 rounded-full bg-primary/10 text-primary font-semibold">{item.price}</span> : null}
          {item.beds != null ? <span className="px-2 py-0.5 rounded-full bg-secondary text-foreground">{item.beds} bd</span> : null}
          {item.baths != null ? <span className="px-2 py-0.5 rounded-full bg-secondary text-foreground">{item.baths} ba</span> : null}
          {item.sqft != null ? <span className="px-2 py-0.5 rounded-full bg-secondary text-foreground">{Number(item.sqft).toLocaleString()} sqft</span> : null}
        </div>

        {Array.isArray(item.open_house_events) && item.open_house_events.length > 0 ? (
          <div className="space-y-1.5">
            <span className="block text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
              Open house dates
            </span>
            <div className="flex flex-wrap gap-1.5">
              {item.open_house_events.map((ev, i) => (
                <button
                  key={i}
                  type="button"
                  onClick={() => onSaveOpenHouseDate?.(item, ev)}
                  disabled={savingEventId === `${item.id}-${i}`}
                  className="inline-flex items-center gap-1.5 rounded-full border border-primary/40 bg-primary/[0.06] px-2.5 py-1 text-[11px] font-semibold text-primary hover:bg-primary/10 transition-colors disabled:opacity-60"
                  title="Save to Hapstr Calendar"
                >
                  <CalendarPlus className="w-3 h-3 shrink-0" />
                  {formatEventChip(ev)}
                </button>
              ))}
            </div>
          </div>
        ) : null}

        {item.price ? (
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => onAffordability?.(item)}
              className="flex flex-col items-start gap-0.5 rounded-xl border border-primary/30 bg-primary/[0.05] px-3 py-2 text-left hover:bg-primary/[0.1] transition-colors"
              title="True monthly cost report"
            >
              <Calculator className="w-4 h-4 text-primary shrink-0 mb-0.5" />
              <span className="text-xs font-semibold text-primary leading-tight">True monthly cost</span>
              <span className="text-[10px] text-muted-foreground truncate w-full">Affordability report</span>
            </button>
            <button
              type="button"
              onClick={() => onMortgageCompare?.(item)}
              className="flex flex-col items-start gap-0.5 rounded-xl border border-primary/30 bg-primary/[0.05] px-3 py-2 text-left hover:bg-primary/[0.1] transition-colors"
              title="Compare owner's mortgage vs your purchase"
            >
              <ArrowLeftRight className="w-4 h-4 text-primary shrink-0 mb-0.5" />
              <span className="text-xs font-semibold text-primary leading-tight">Seller's Mortgage Compare</span>
              <span className="text-[10px] text-muted-foreground truncate w-full">Owner vs your purchase</span>
            </button>
          </div>
        ) : null}

        {/* Plan a visit — first stage of the two-stage lifecycle (planned → on-site) */}
        <button
          type="button"
          onClick={() => onPlanVisit(item)}
          disabled={starting}
          className="w-full flex items-center gap-3 rounded-xl bg-primary px-3 py-2.5 text-left hover:bg-primary/90 transition-colors disabled:opacity-60"
        >
          <span className="flex-1 min-w-0">
            <span className="block text-xs font-semibold text-white">Plan visit</span>
            <span className="block text-[11px] text-white/80 truncate">Plan & review before going on-site</span>
          </span>
          {starting ? <Loader2 className="w-5 h-5 text-white animate-spin shrink-0" /> : <CalendarPlus className="w-5 h-5 text-white shrink-0" />}
        </button>

        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => onBuyerView(item)}
            className="flex-1 flex items-center justify-center gap-2 rounded-xl border border-border/60 bg-secondary/20 px-3 py-2.5 hover:bg-secondary/40 transition-colors"
            title="Open buyer view"
          >
            <Box className="w-4 h-4 text-foreground/60 shrink-0" />
            <span className="text-xs font-semibold text-foreground">WorkSpace</span>
          </button>
          <a
            href={item.url}
            target="_blank"
            rel="noreferrer"
            className="flex-1 inline-flex items-center justify-center gap-2 rounded-xl border border-border/60 bg-secondary/20 px-3 py-2.5 hover:bg-secondary/40 transition-colors"
          >
            <ExternalLink className="w-4 h-4 text-foreground/60 shrink-0" />
            <span className="text-xs font-semibold text-foreground">Source</span>
          </a>
        </div>

        {/* Visit status — the review → tour stage tracker */}
        <div className="space-y-1.5">
          <label htmlFor={`visit-status-${item.id}`} className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
            Visit status
          </label>
          <select
            id={`visit-status-${item.id}`}
            value={item.visit_status || 'to_review'}
            onChange={(e) => onStatusChange(item.id, e.target.value)}
            className="w-full px-2.5 py-1.5 text-xs bg-secondary/30 border border-border/60 rounded-lg text-foreground focus:outline-none focus:ring-2 focus:ring-primary/40"
          >
            {VISIT_STATUSES.map((s) => (
              <option key={s.id} value={s.id}>{s.label}</option>
            ))}
          </select>
        </div>
      </div>
    </div>
  );
}