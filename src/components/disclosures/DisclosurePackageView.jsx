import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Check, ChevronRight, Copy, Link2, MessageSquare, Pencil, Share2, ShieldCheck } from 'lucide-react';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { aggregateViewers, formatLastSeen } from '@/lib/disclosureEngagement';
import PackageDocumentsTab from './PackageDocumentsTab';
import ViewersTab from './ViewersTab';
import ActivityTab from './ActivityTab';

/** Brand accent used for primary actions and the active tab, matching the HomeLight reference. */
export const ACCENT_SOLID = 'bg-[#3B9BE8] text-white hover:bg-[#2D8AD8] disabled:bg-[#9CCBF3] disabled:hover:bg-[#9CCBF3]';
const TAB_CLASS =
  'rounded-none border-b-2 border-transparent bg-transparent px-1 pb-2.5 pt-1 text-[13px] font-semibold text-slate-500 shadow-none transition-colors hover:text-slate-800 data-[state=active]:border-[#3B9BE8] data-[state=active]:bg-transparent data-[state=active]:text-[#2B7FC4] data-[state=active]:shadow-none';

const OUTLINE_BUTTON =
  'inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#D7DEE7] bg-white px-3.5 text-[13px] font-semibold text-slate-700 transition-colors hover:bg-[#F1F5F9]';

const INPUT =
  'h-10 w-full rounded-lg border border-[#D7DEE7] bg-white px-3 text-[13px] text-slate-900 outline-none transition-colors focus:border-[#3B9BE8] focus:ring-2 focus:ring-[#3B9BE8]/20';

const ROLE_OPTIONS = [
  { value: 'buyer', label: 'Buyer' },
  { value: 'buyer_agent', label: 'Buyer agent' },
  { value: 'other', label: 'Other' },
];

/**
 * Realtor view of a listing's disclosure package.
 * Presentational: the parent supplies data and handlers, so the same screen
 * serves the public demo and the signed-in app.
 */
export default function DisclosurePackageView({
  listing,
  documents,
  events,
  inspectionShares,
  sharedAt,
  shareUrl,
  uploading = false,
  backTo = '/app/listings',
  sampleData = false,
  onAddFiles,
  onRejectFiles,
  onViewDocument,
  onDownloadDocument,
  onDownloadAll,
  onRemoveDocument,
  onCopied,
  onEditInfo,
  onMessages,
}) {
  const [tab, setTab] = useState('documents');
  const [shareOpen, setShareOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const [recipient, setRecipient] = useState({ role: 'buyer_agent', name: '', email: '' });
  const [showLink, setShowLink] = useState(false);

  const viewers = useMemo(() => aggregateViewers(events, documents.length), [events, documents.length]);

  const viewCounts = useMemo(() => {
    const seen = {};
    for (const event of events) {
      if (!event.documentId) continue;
      if (event.action !== 'viewed_document' && event.action !== 'downloaded_document') continue;
      (seen[event.documentId] ||= new Set()).add(event.viewerKey);
    }
    return Object.fromEntries(Object.entries(seen).map(([id, set]) => [id, set.size]));
  }, [events]);

  const isShared = Boolean(sharedAt) && documents.length > 0;
  const statusLine = isShared
    ? `Status: shared · ${viewers.length} ${viewers.length === 1 ? 'viewer' : 'viewers'} · link created ${formatLastSeen(
        sharedAt,
      ).toLowerCase()}`
    : 'Status: not shared yet · add documents, then share the link';

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      onCopied?.(shareUrl);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      onCopied?.(shareUrl, new Error('Copy failed'));
    }
  };

  const openShare = () => {
    setShowLink(false);
    setCopied(false);
    setShareOpen(true);
  };

  const buildMailto = () => {
    const greeting = recipient.name.trim() ? `Hi ${recipient.name.trim()},` : 'Hi,';
    const body = `${greeting}\n\nHere are the disclosures for ${listing.title}, ${listing.address}. You can open them any time:\n\n${shareUrl}`;
    return `mailto:${encodeURIComponent(recipient.email.trim())}?subject=${encodeURIComponent(
      `Disclosure package for ${listing.title}`,
    )}&body=${encodeURIComponent(body)}`;
  };

  const facts = [
    listing.address,
    listing.price,
    listing.beds ? `${listing.beds} bed` : null,
    listing.baths ? `${listing.baths} bath` : null,
    listing.sqft ? `${listing.sqft} sq ft` : null,
  ]
    .filter(Boolean)
    .join(' · ');

  return (
    <div className="mx-auto w-full max-w-5xl px-4 py-6 sm:px-6 sm:py-8">
      <nav aria-label="Breadcrumb" className="flex items-center gap-1 text-[12px] text-slate-500">
        <Link to={backTo} className="font-medium hover:text-slate-800">
          Listings
        </Link>
        <ChevronRight className="h-3 w-3" />
        <span className="max-w-[40vw] truncate">{listing.title}</span>
        <ChevronRight className="h-3 w-3" />
        <span className="font-semibold text-slate-800">Disclosures</span>
      </nav>

      <header className="mt-4 flex flex-wrap items-center gap-3.5 rounded-2xl border border-[#D7DEE7] bg-white p-3.5 shadow-[0_1px_2px_rgba(15,23,42,0.04)] sm:p-4">
        {listing.photoUrl ? (
          <img
            src={listing.photoUrl}
            alt=""
            className="h-14 w-14 shrink-0 rounded-lg border border-[#D7DEE7] object-cover sm:h-16 sm:w-16"
            referrerPolicy="no-referrer"
          />
        ) : (
          <div className="h-14 w-14 shrink-0 rounded-lg border border-[#D7DEE7] bg-[#EEF2F7] sm:h-16 sm:w-16" />
        )}
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="truncate text-[17px] font-bold tracking-tight text-slate-900 sm:text-[19px]">
              {listing.title}
            </h1>
            {listing.status ? (
              <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700 ring-1 ring-inset ring-emerald-200">
                {listing.status}
              </span>
            ) : null}
          </div>
          <p className="mt-0.5 truncate text-[12px] text-slate-500 sm:text-[13px]">{facts}</p>
        </div>
        {onEditInfo || onMessages ? (
          <div className="flex shrink-0 items-center gap-2">
            {onEditInfo ? (
              <button type="button" onClick={onEditInfo} className={OUTLINE_BUTTON}>
                <Pencil className="h-3.5 w-3.5" />
                Edit info
              </button>
            ) : null}
            {onMessages ? (
              <button type="button" onClick={onMessages} className={OUTLINE_BUTTON}>
                <MessageSquare className="h-3.5 w-3.5" />
                Messages
              </button>
            ) : null}
          </div>
        ) : null}
      </header>

      <section className="mt-6">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="text-[22px] font-bold tracking-tight text-slate-900">Disclosure package</h2>
            <p className="mt-1 text-[13px] text-slate-500">{statusLine}</p>
          </div>
          <div className="flex items-center gap-2">
            <button type="button" onClick={copyLink} className={OUTLINE_BUTTON}>
              {copied ? <Check className="h-4 w-4 text-emerald-600" /> : <Link2 className="h-4 w-4" />}
              {copied ? 'Copied' : 'Copy link'}
            </button>
            <button
              type="button"
              onClick={openShare}
              className={`inline-flex h-9 items-center gap-1.5 rounded-lg px-3.5 text-[13px] font-semibold transition-colors ${ACCENT_SOLID}`}
            >
              <Share2 className="h-4 w-4" />
              Share package
            </button>
          </div>
        </div>

        <div className="mt-4 flex gap-3 rounded-xl border border-sky-100 bg-sky-50/60 px-4 py-3">
          <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-sky-700" />
          <p className="text-[12.5px] leading-snug text-slate-700">
            <span className="font-semibold text-slate-900">Buyers stay in control.</span> Anyone with your link can
            open these documents without waiting for you. Buyers decide whether to share their own inspection
            reports with you, and you only see the ones they choose to share.
          </p>
        </div>

        {sampleData ? (
          <p className="mt-3 text-[12px] font-medium text-amber-700">
            Sample data. Nothing here is saved or sent to anyone.
          </p>
        ) : null}

        <Tabs value={tab} onValueChange={setTab} className="mt-5">
          <TabsList className="h-auto w-full justify-start gap-6 rounded-none border-b border-[#D7DEE7] bg-transparent p-0">
            <TabsTrigger value="documents" className={TAB_CLASS}>
              Package documents
              <Count value={documents.length} />
            </TabsTrigger>
            <TabsTrigger value="viewers" className={TAB_CLASS}>
              Viewers
              <Count value={viewers.length} />
            </TabsTrigger>
            <TabsTrigger value="activity" className={TAB_CLASS}>
              Activity
            </TabsTrigger>
          </TabsList>

          <TabsContent value="documents" className="mt-5">
            <PackageDocumentsTab
              documents={documents}
              viewCounts={viewCounts}
              uploading={uploading}
              onAddFiles={onAddFiles}
              onRejectFiles={onRejectFiles}
              onView={onViewDocument}
              onDownload={onDownloadDocument}
              onDownloadAll={onDownloadAll}
              onRemove={onRemoveDocument}
            />
          </TabsContent>
          <TabsContent value="viewers" className="mt-5">
            <ViewersTab viewers={viewers} inspectionShares={inspectionShares} />
          </TabsContent>
          <TabsContent value="activity" className="mt-5">
            <ActivityTab events={events} documents={documents} />
          </TabsContent>
        </Tabs>
      </section>

      <Dialog open={shareOpen} onOpenChange={setShareOpen}>
        <DialogContent className="max-w-lg overflow-hidden rounded-2xl border-[#D7DEE7] bg-white p-0">
          <DialogHeader className="border-b border-[#EAEFF5] px-6 py-4 text-left">
            <DialogTitle className="text-[18px] font-bold text-slate-900">Share package</DialogTitle>
            <DialogDescription className="text-[13px] leading-snug text-slate-500">
              Anyone with this link can open the documents. They are asked for a name so you can see who looked.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 px-6 py-5">
            <label className="block">
              <span className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wide text-slate-500">Role</span>
              <select
                value={recipient.role}
                onChange={(e) => setRecipient({ ...recipient, role: e.target.value })}
                className={`${INPUT} pr-8`}
              >
                {ROLE_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </label>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <label className="block">
                <span className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wide text-slate-500">Name</span>
                <input
                  value={recipient.name}
                  onChange={(e) => setRecipient({ ...recipient, name: e.target.value })}
                  placeholder="Jane Agent"
                  className={INPUT}
                />
              </label>
              <label className="block">
                <span className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wide text-slate-500">Email</span>
                <input
                  type="email"
                  value={recipient.email}
                  onChange={(e) => setRecipient({ ...recipient, email: e.target.value })}
                  placeholder="name@example.com"
                  className={INPUT}
                />
              </label>
            </div>

            {showLink ? (
              <div>
                <span className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wide text-slate-500">Link</span>
                <div className="flex items-center gap-2 rounded-lg border border-[#D7DEE7] bg-[#F8FAFC] px-3 py-2">
                  <input
                    readOnly
                    value={shareUrl}
                    aria-label="Disclosure package link"
                    onFocus={(e) => e.target.select()}
                    className="min-w-0 flex-1 bg-transparent text-[12px] text-slate-700 outline-none"
                  />
                  <button
                    type="button"
                    onClick={copyLink}
                    className="inline-flex shrink-0 items-center gap-1.5 rounded-md bg-white px-2.5 py-1 text-[12px] font-semibold text-slate-700 ring-1 ring-inset ring-[#D7DEE7] hover:bg-[#F1F5F9]"
                  >
                    {copied ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
                    {copied ? 'Copied' : 'Copy'}
                  </button>
                </div>
              </div>
            ) : null}
          </div>

          <div className="flex items-center justify-between gap-2 border-t border-[#EAEFF5] bg-[#F8FAFC] px-6 py-4">
            <button type="button" onClick={() => setShowLink(true)} className={OUTLINE_BUTTON}>
              <Link2 className="h-4 w-4" />
              Get share link
            </button>
            <button
              type="button"
              disabled={!recipient.email.trim()}
              onClick={() => {
                window.location.href = buildMailto();
              }}
              className={`inline-flex h-9 items-center gap-1.5 rounded-lg px-4 text-[13px] font-semibold transition-colors ${ACCENT_SOLID}`}
            >
              <Share2 className="h-4 w-4" />
              Share package
            </button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function Count({ value }) {
  return (
    <span className="ml-1.5 rounded-full bg-[#EEF2F7] px-1.5 py-0.5 text-[10px] font-bold tabular-nums text-slate-600">
      {value}
    </span>
  );
}
