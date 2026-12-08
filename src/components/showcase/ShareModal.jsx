import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useQuery } from '@tanstack/react-query';
import { X, Copy, Check, Mail, Plus, Send, Loader2, Share2, QrCode, Printer, Download, ImagePlus, ChevronDown } from 'lucide-react';
import QRCode from 'qrcode';
import { isImageDataUrl, qrFileName } from '@/lib/qrDownload';
import { base44 } from '@/api/base44Client';
import { track } from '@/lib/analytics';
import { buyerViewUrl } from '@/lib/buyerViewNavigation';
import { trackHeatmapEvent } from '@/features/heatmap';
import { recordListingUrl } from '@/lib/listingHistory';
import { ensureOpenHouseRecord } from '@/lib/openHouseApi';
import { openHouseQrUrl } from '@/lib/openHouseNavigation';
import { cleanListingText, listingDisplayTitle } from '@/lib/listingDetails';
import { displayablePhotoUrl, ensureListingCoverUrl, resolveListingCoverUrl } from '@/lib/propertyPhotos';
import HapstrLogo from '@/components/brand/HapstrLogo';
import { toast } from '@/components/ui/use-toast';

const EMPHASIS = '#0F172A';
const MonoIcon = ({ children }) => (
  <span style={{ display: 'flex', width: 18, height: 18, alignItems: 'center', justifyContent: 'center', color: EMPHASIS }}>
    {children}
  </span>
);
const FacebookIcon = () => (
  <MonoIcon><svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor"><path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z"/></svg></MonoIcon>
);
const LinkedInIcon = () => (
  <MonoIcon><svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor"><path d="M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433a2.062 2.062 0 0 1-2.063-2.065 2.064 2.064 0 1 1 2.063 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z"/></svg></MonoIcon>
);
const InstagramIcon = () => (
  <MonoIcon><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2"><rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.5" cy="6.5" r="1" fill="currentColor" stroke="none"/></svg></MonoIcon>
);
const TikTokIcon = () => (
  <MonoIcon><svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor"><path d="M19.59 6.69a4.83 4.83 0 0 1-3.77-4.25V2h-3.45v13.67a2.89 2.89 0 0 1-2.88 2.5 2.89 2.89 0 0 1-2.89-2.89 2.89 2.89 0 0 1 2.89-2.89c.28 0 .54.04.79.1V9.01a6.33 6.33 0 0 0-.79-.05 6.34 6.34 0 0 0-6.34 6.34 6.34 6.34 0 0 0 6.34 6.34 6.34 6.34 0 0 0 6.33-6.34V8.69a8.18 8.18 0 0 0 4.78 1.52V6.75a4.85 4.85 0 0 1-1.01-.06z"/></svg></MonoIcon>
);
const OtherIcon = () => (
  <MonoIcon><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="16"/><line x1="8" y1="12" x2="16" y2="12"/></svg></MonoIcon>
);
const TwitterIcon = () => (
  <MonoIcon><svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor"><path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-4.714-6.231-5.401 6.231H2.747l7.73-8.835L1.254 2.25H8.08l4.259 5.629 5.905-5.629Zm-1.161 17.52h1.833L7.084 4.126H5.117z"/></svg></MonoIcon>
);

const PLATFORMS = [
  { id: 'twitter',   label: 'Twitter/X',  Icon: TwitterIcon },
  { id: 'facebook',  label: 'Facebook',   Icon: FacebookIcon },
  { id: 'linkedin',  label: 'LinkedIn',   Icon: LinkedInIcon },
  { id: 'instagram', label: 'Instagram',  Icon: InstagramIcon },
  { id: 'tiktok',    label: 'TikTok',     Icon: TikTokIcon },
  { id: 'other',     label: 'Other',      Icon: OtherIcon },
];

function dateStamp() {
  const d = new Date();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  const yyyy = d.getFullYear();
  return `${mm}${dd}${yyyy}`;
}

function slugify(text) {
  const base = text.toLowerCase().trim()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '')
    .replace(/-+/g, '-')
    .slice(0, 30);
  return base + dateStamp();
}

const INK = '#1A1A2E';
const BORDER = '#D7DEE7';
const MUTED = '#64748B';
const SURFACE = '#F8FAFC';
const MODAL_BG = {
  backgroundColor: '#FFFFFF',
  border: `1px solid ${BORDER}`,
  boxShadow: '0 20px 50px rgba(15, 23, 42, 0.12)',
};
const INPUT_STYLE = {
  backgroundColor: SURFACE,
  border: `1px solid ${BORDER}`,
};
const BTN_STYLE = {
  backgroundColor: '#FFFFFF',
  border: `1px solid ${BORDER}`,
};
const ICON_BG = { backgroundColor: '#EEF2F7' };
const ACCENT = INK;
const ACCENT_SOFT = 'rgba(26, 26, 46, 0.06)';

function ShareSectionHeader({ icon: Icon, label }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
      <Icon size={13} color={MUTED} />
      <span style={{ fontSize: '11px', fontWeight: 700, color: MUTED, textTransform: 'uppercase', letterSpacing: '0.08em' }}>{label}</span>
    </div>
  );
}

async function bumpShareCount(showcase) {
  if (!showcase?.id) return;
  try {
    await base44.entities.Showcase.update(showcase.id, {
      realtor_share_count: (showcase.realtor_share_count || 0) + 1,
    });
  } catch {
    // Guests / non-owners may not be allowed to update — sharing still works.
  }
}

async function ensureTrackableLink(showcase, { slug, label, platform, click_count = 0 }) {
  if (!showcase?.id || !slug) return;
  try {
    const existing = await base44.entities.TrackableLink.filter({ showcase_id: showcase.id, slug });
    if (existing.length === 0) {
      await base44.entities.TrackableLink.create({
        showcase_id: showcase.id,
        showcase_token: showcase.share_token,
        slug,
        label,
        platform,
        click_count,
      });
    } else if (click_count) {
      await base44.entities.TrackableLink.update(existing[0].id, {
        click_count: (existing[0].click_count || 0) + 1,
        last_clicked_at: new Date().toISOString(),
      });
    }
  } catch {
    // Tracking is best-effort for guests.
  }
}

/**
 * Share Showcase body — used by the modal and the post-publish success panel.
 * @param {{ showcase: object, onClose?: () => void, showClose?: boolean, compact?: boolean }} props
 */
export function ShareShowcasePanel({ showcase, onClose, showClose = false, compact = false, initialQr = false }) {
  const [autoShare, setAutoShare] = useState(showcase?.auto_share || false);
  const [directIdentifier, setDirectIdentifier] = useState('');
  const [copied, setCopied] = useState(false);
  const [contacts, setContacts] = useState(['']);
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);
  const [qrCodes, setQrCodes] = useState(null);
  const [qrGenerating, setQrGenerating] = useState(false);
  const [qrVisible, setQrVisible] = useState(false);
  const [openHouseToken, setOpenHouseToken] = useState(null);
  const [coverFailed, setCoverFailed] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);

  const headline = listingDisplayTitle(showcase);
  const address = cleanListingText(showcase?.address);
  const price = cleanListingText(showcase?.price);
  const showAddress = address && address !== headline;
  const directCover = resolveListingCoverUrl(showcase);
  const { data: ensuredCover = '' } = useQuery({
    queryKey: ['share-cover', showcase?.id, showcase?.thumbnail_url, showcase?.mls_link],
    queryFn: () => ensureListingCoverUrl(showcase),
    enabled: Boolean(showcase?.id) && !directCover,
    staleTime: 5 * 60_000,
  });
  const coverUrl = displayablePhotoUrl(directCover || ensuredCover);
  useEffect(() => {
    setCoverFailed(false);
  }, [coverUrl]);
  const showPhoto = Boolean(coverUrl) && !coverFailed;

  const baseUrl = buyerViewUrl(showcase?.share_token);
  const slug = slugify(directIdentifier);
  const directUrl = slug ? buyerViewUrl(showcase?.share_token, { slug }) : '';
  const copyUrl = directUrl || baseUrl;
  const qrTargetUrl = directUrl || baseUrl;
  const openHouseShareUrl = openHouseQrUrl(openHouseToken);

  // Mint / reuse a shareable open-house QR without putting the tour live.
  useEffect(() => {
    if (!showcase?.id) return undefined;
    let cancelled = false;
    ensureOpenHouseRecord(showcase, { activate: false })
      .then((oh) => { if (!cancelled && oh?.share_token) setOpenHouseToken(oh.share_token); })
      .catch(() => {});
    return () => { cancelled = true; };
  }, [showcase?.id]);

  const workspaceQrEntry = {
    id: 'workspace',
    label: 'Home workspace',
    hint: 'Full listing, 3D view & family discussion',
    url: qrTargetUrl,
    dataUrl: qrCodes?.workspace || null,
  };

  const qrEntries = workspaceQrEntry.url && workspaceQrEntry.dataUrl ? [workspaceQrEntry] : [];

  useEffect(() => {
    if (!compact || !qrTargetUrl || qrCodes?.workspace) return undefined;
    let cancelled = false;
    const options = {
      width: 320,
      margin: 2,
      color: { dark: '#0a0a0f', light: '#ffffff' },
      errorCorrectionLevel: 'M',
    };
    (async () => {
      setQrGenerating(true);
      try {
        const workspace = await QRCode.toDataURL(qrTargetUrl, options);
        if (!cancelled) {
          setQrCodes({ workspace, openHouse: null });
          setQrVisible(true);
        }
      } catch {
        // ignore
      } finally {
        if (!cancelled) setQrGenerating(false);
      }
    })();
    return () => { cancelled = true; };
  }, [compact, qrTargetUrl, qrCodes?.workspace]);

  const copyLink = async () => {
    if (!copyUrl) return;
    try {
      await navigator.clipboard.writeText(copyUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
      toast({ title: 'Link copied' });
      track('share_link_copied', { showcase_id: showcase?.id, slug: slug || 'base' });
      if (slug) {
        await ensureTrackableLink(showcase, { slug, label: directIdentifier, platform: 'direct' });
      }
      await bumpShareCount(showcase);
      trackHeatmapEvent({ event_type: 'listing_share', listing_id: showcase.id, realtor_id: showcase.created_by_id, platform: 'direct' });
      recordListingUrl({ url: copyUrl, source: 'share_modal', showcaseId: showcase?.id, showcaseToken: showcase?.share_token, urlType: 'Hapstr' });
    } catch (err) {
      toast({
        title: 'Could not copy link',
        description: err?.message || 'Please try again.',
        variant: 'destructive',
      });
    }
  };

  const socialShare = async (platform) => {
    const s = platform + dateStamp();
    const url = `${baseUrl}?slug=${s}`;
    const shareLabel = headline || 'this property';
    const socialUrls = {
      twitter: `https://twitter.com/intent/tweet?text=${encodeURIComponent(`Check out this property: ${shareLabel}`)}&url=${encodeURIComponent(url)}`,
      facebook: `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url)}`,
      linkedin: `https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(url)}`,
    };
    if (socialUrls[platform]) window.open(socialUrls[platform], '_blank');
    track('share_social', { showcase_id: showcase?.id, platform });
    await ensureTrackableLink(showcase, { slug: s, label: platform, platform, click_count: 1 });
    // Do not bump realtor_share_count here — Listings "Direct shares" is for
    // copy/text/chat only. Social opens a share sheet and often never posts.
    trackHeatmapEvent({ event_type: 'listing_share', listing_id: showcase.id, realtor_id: showcase.created_by_id, platform });
    recordListingUrl({ url, source: 'social', showcaseId: showcase?.id, showcaseToken: showcase?.share_token, urlType: 'Hapstr' });
  };

  const sendInvites = async () => {
    const emails = contacts.filter(c => c.includes('@'));
    if (!emails.length) return;
    setSending(true);
    try {
      await Promise.all(emails.map(email =>
        base44.integrations.Core.SendEmail({
          to: email,
          subject: `You're invited to view ${headline}`,
          body: `Hi! You've been invited to explore a 3D property showcase.\n\n${headline}\n${address || ''}\n${price ? `Price: ${price}` : ''}\n\nView the interactive 3D tour: ${baseUrl}\n\nPowered by HapSTR`,
        }),
      ));
      track('share_invite_sent', { showcase_id: showcase?.id, invite_count: emails.length });
      await bumpShareCount(showcase);
      recordListingUrl({ url: baseUrl, source: 'email', showcaseId: showcase?.id, showcaseToken: showcase?.share_token, urlType: 'Hapstr' });
      setSent(true);
      setTimeout(() => setSent(false), 3000);
    } catch {
      // Email may be unavailable for guests / local.
    } finally {
      setSending(false);
    }
  };

  const toggleAutoShare = async () => {
    const next = !autoShare;
    setAutoShare(next);
    if (showcase?.id) {
      try {
        await base44.entities.Showcase.update(showcase.id, { auto_share: next });
      } catch {
        // ignore
      }
    }
  };

  // Daisy fix: Home's "QR" quick action opens Share with the QR already showing (one tap).
  const autoQrDone = useRef(false);
  useEffect(() => {
    if (!initialQr || autoQrDone.current || !qrTargetUrl) return;
    autoQrDone.current = true;
    generateQr();
  }, [initialQr, qrTargetUrl]);

  const generateQr = async () => {
    if (qrVisible) {
      setQrVisible(false);
      return;
    }
    if (qrCodes) {
      setQrVisible(true);
      return;
    }
    if (!qrTargetUrl) return;
    setQrGenerating(true);
    try {
      const options = {
        width: 320,
        margin: 2,
        color: { dark: '#0a0a0f', light: '#ffffff' },
        errorCorrectionLevel: 'M',
      };
      const workspace = await QRCode.toDataURL(qrTargetUrl, options);
      setQrCodes({ workspace, openHouse: null });
      setQrVisible(true);
      track('share_qr_generated', { showcase_id: showcase?.id, open_house: false });
      await ensureTrackableLink(showcase, { slug: slug || 'qr', label: directIdentifier || 'QR Code', platform: 'qr' });
      await bumpShareCount(showcase);
      trackHeatmapEvent({ event_type: 'listing_share', listing_id: showcase.id, realtor_id: showcase.created_by_id, platform: 'qr' });
      recordListingUrl({ url: qrTargetUrl, source: 'qr', showcaseId: showcase?.id, showcaseToken: showcase?.share_token, urlType: 'Hapstr' });
    } catch {
      // ignore generation errors
    } finally {
      setQrGenerating(false);
    }
  };

  const printQr = ({ dataUrl, url, label, hint } = {}) => {
    if (!dataUrl) return;
    const w = window.open('', '_blank');
    if (!w) return;
    const titleText = headline || 'Property Showcase';
    const addressText = address || '';
    const urlText = url || '';
    w.document.write(`
      <html>
      <head><title>QR Code — ${titleText.replace(/</g, '&lt;')}</title>
      <style>
        body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; display: flex; flex-direction: column; align-items: center; justify-content: center; min-height: 100vh; margin: 0; padding: 40px; text-align: center; }
        h1 { font-size: 22px; margin: 0 0 8px; }
        p { font-size: 14px; color: #555; margin: 4px 0; }
        img { width: 320px; height: 320px; margin: 24px 0; }
        .url { font-family: monospace; font-size: 12px; color: #888; word-break: break-all; max-width: 360px; }
      </style>
      </head>
      <body>
        <h1>${titleText.replace(/</g, '&lt;')}</h1>
        ${addressText ? `<p>${addressText.replace(/</g, '&lt;')}</p>` : ''}
        <img src="${dataUrl}" alt="QR Code" />
        <p><strong>${label || ''}</strong>${hint ? ` — ${hint}` : ''}</p>
        <p class="url">${urlText}</p>
        <p style="margin-top:16px;font-size:12px;color:#aaa;">Scan to open this link</p>
      </body>
      </html>
    `);
    w.document.close();
    w.focus();
    setTimeout(() => { w.print(); }, 250);
  };

  // Saves the QR image on this device. Built from the on-screen data URL: no network call.
  const downloadQr = ({ dataUrl, label } = {}) => {
    if (!isImageDataUrl(dataUrl)) return;
    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = qrFileName({ label, token: showcase?.share_token, address: showcase?.address });
    document.body.appendChild(a);
    a.click();
    a.remove();
    track('share_qr_downloaded', { showcase_id: showcase?.id });
  };

  const shareQr = async ({ dataUrl, url, label } = {}) => {
    if (!dataUrl || !url) return;
    const shareTitle = `${headline || 'Property Showcase'} — ${label || 'QR Code'}`;
    if (navigator.share) {
      try {
        const blob = await (await fetch(dataUrl)).blob();
        const file = new File([blob], `qr-${label ? label.toLowerCase().replace(/\s+/g, '-') : 'showcase'}-${showcase?.share_token || 'showcase'}.png`, { type: 'image/png' });
        if (navigator.canShare && navigator.canShare({ files: [file] })) {
          await navigator.share({
            title: shareTitle,
            text: `Check out this property: ${headline || ''}`,
            url,
            files: [file],
          });
          track('share_qr_shared', { showcase_id: showcase?.id, method: 'native' });
          return;
        }
        await navigator.share({
          title: shareTitle,
          text: `Check out this property: ${headline || ''}`,
          url,
        });
        track('share_qr_shared', { showcase_id: showcase?.id, method: 'native' });
      } catch {
        // user cancelled or share failed
      }
    } else {
      navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
      track('share_qr_shared', { showcase_id: showcase?.id, method: 'clipboard' });
    }
  };

  const pad = compact ? '16px' : '20px';
  const copyBtnHeight = compact ? undefined : 48;

  const renderQrCard = (entry) => (
    <div key={entry.id} style={{ padding: '16px', borderRadius: '16px', background: SURFACE, border: `1px solid ${BORDER}`, textAlign: 'center' }}>
      <p style={{ fontSize: '12px', fontWeight: 700, color: MUTED, textTransform: 'uppercase', letterSpacing: '0.06em', margin: '0 0 2px' }}>{entry.label}</p>
      <p style={{ fontSize: '12px', color: MUTED, margin: '0 0 10px' }}>{entry.hint}</p>
      <img src={entry.dataUrl} alt={`QR code — ${entry.label}`} style={{ width: '200px', height: '200px', borderRadius: '12px', margin: '0 auto 12px', display: 'block', border: `1px solid ${BORDER}` }} />
      {/* Daisy polish (8 Dec 2026): one primary (Share) on its own row, Print and Download as quiet
          equals below. Shared .hk-btn look: 44px on phones, 40px from 640px, focus ring, 150ms hover. */}
      <div className="grid grid-cols-2 gap-2">
        <button type="button" onClick={() => shareQr(entry)} className="hk-btn hk-btn-primary col-span-2 px-3">
          <Share2 size={16} aria-hidden="true" /> Share
        </button>
        <button type="button" onClick={() => printQr(entry)} className="hk-btn px-3">
          <Printer size={16} aria-hidden="true" /> Print
        </button>
        <button type="button" onClick={() => downloadQr(entry)} aria-label="Download QR code image" className="hk-btn px-3">
          <Download size={16} aria-hidden="true" /> Download
        </button>
      </div>
    </div>
  );

  return (
    <div style={{ color: INK, display: 'flex', flexDirection: 'column', maxHeight: 'inherit', minHeight: 0 }}>
      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '12px', padding: compact ? '14px 16px 12px' : '18px 20px 14px', borderBottom: `1px solid ${BORDER}`, flexShrink: 0 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px', minWidth: 0 }}>
          <div style={{ width: compact ? 52 : 56, height: compact ? 52 : 56, borderRadius: 14, overflow: 'hidden', flexShrink: 0, border: `1px solid ${BORDER}`, background: '#EEF2F7' }}>
            {showPhoto ? (
              <img
                src={coverUrl}
                alt=""
                referrerPolicy="no-referrer"
                style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                onError={() => setCoverFailed(true)}
              />
            ) : (
              <div style={{ width: '100%', height: '100%', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 4, background: 'linear-gradient(180deg, #F8FAFC, #E8EEF4)' }}>
                <ImagePlus size={16} color="#94A3B8" />
                <HapstrLogo height={12} variant="ink" />
              </div>
            )}
          </div>
          <div style={{ minWidth: 0 }}>
            <h2 style={{ fontSize: compact ? '16px' : '18px', fontWeight: 700, color: INK, margin: 0, letterSpacing: '-0.02em' }}>Share listing</h2>
            <p style={{ fontSize: '13px', color: '#0F172A', margin: '4px 0 0', fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{headline}</p>
            {showAddress ? (
              <p style={{ fontSize: '12px', color: MUTED, margin: '2px 0 0', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{address}</p>
            ) : null}
            {price ? (
              <p style={{ fontSize: '13px', color: INK, margin: '4px 0 0', fontWeight: 700 }}>{price}</p>
            ) : null}
          </div>
        </div>
        {showClose && onClose && (
          <button type="button" onClick={onClose} aria-label="Close share" style={{ background: SURFACE, border: `1px solid ${BORDER}`, borderRadius: 12, cursor: 'pointer', padding: 0, width: 44, height: 44, display: 'flex', alignItems: 'center', justifyContent: 'center', color: MUTED, flexShrink: 0 }}>
            <X size={16} />
          </button>
        )}
      </div>

      <div className="hapstr-share-scroll" style={{ padding: `0 ${pad} ${pad}`, paddingTop: 16, overflowY: 'auto', overscrollBehavior: 'contain', minHeight: 0, flex: 1 }}>
        <button
          type="button"
          onClick={copyLink}
          disabled={!copyUrl}
          aria-disabled={!copyUrl}
          className={copyUrl && !copied ? 'hapstr-copy-pulse' : ''}
          style={{
            width: '100%',
            marginBottom: 14,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 10,
            padding: compact ? '16px 18px' : '0 18px',
            minHeight: copyBtnHeight || undefined,
            height: copyBtnHeight,
            borderRadius: 16,
            border: 'none',
            background: copyUrl ? EMPHASIS : 'var(--ds-surface-2)',
            color: copyUrl ? '#FFFFFF' : 'var(--ds-text-2)',
            opacity: copyUrl ? 1 : 0.55,
            fontSize: compact ? 16 : 15,
            fontWeight: 700,
            cursor: copyUrl ? 'pointer' : 'not-allowed',
            boxSizing: 'border-box',
          }}
        >
          {copied ? <Check size={20} /> : <Copy size={20} />}
          {copied ? 'Link copied' : (copyUrl ? 'Copy link' : 'Copy link (not ready)')}
        </button>

        {copyUrl ? (
          <p style={{ fontSize: 13, color: MUTED, margin: '0 0 12px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', textAlign: 'center' }}>
            {copyUrl}
          </p>
        ) : (
          <div role="status" style={{ background: 'var(--ds-surface-2)', borderRadius: 12, padding: 12, margin: '0 0 14px' }}>
            <p style={{ fontSize: 14, fontWeight: 600, color: 'var(--ds-text-1)', margin: 0 }}>No share link yet</p>
            <p style={{ fontSize: 13, color: 'var(--ds-text-2)', margin: '4px 0 0' }}>
              This home needs one more save before it can be shared. Open Edit, tap Save, then come back here.
            </p>
          </div>
        )}

        {compact && (
          <div style={{ marginBottom: 14 }}>
            <ShareSectionHeader icon={QrCode} label="QR code" />
            {qrGenerating && !workspaceQrEntry.dataUrl ? (
              <p style={{ fontSize: 13, color: MUTED, margin: '12px 0 0', display: 'flex', alignItems: 'center', gap: 8 }}>
                <Loader2 size={15} style={{ animation: 'spin 1s linear infinite' }} /> Generating…
              </p>
            ) : null}
            {workspaceQrEntry.dataUrl ? (
              <div style={{ marginTop: 10 }}>{renderQrCard(workspaceQrEntry)}</div>
            ) : null}
          </div>
        )}

        {!compact && (
        <div style={{ marginBottom: '14px' }}>
          <ShareSectionHeader icon={QrCode} label="QR code" />
          <button
            type="button"
            onClick={generateQr}
            disabled={qrGenerating || !qrTargetUrl}
            style={{ ...BTN_STYLE, width: '100%', marginTop: 10, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px', padding: '12px 14px', borderRadius: '12px', cursor: (qrGenerating || !qrTargetUrl) ? 'default' : 'pointer', color: INK, fontSize: '14px', fontWeight: 600, opacity: (qrGenerating || !qrTargetUrl) ? 0.45 : 1 }}
          >
            {qrGenerating ? <><Loader2 size={15} style={{ animation: 'spin 1s linear infinite' }} /> Generating…</>
              : qrVisible ? <>Hide QR code</>
              : <>Show QR code</>}
          </button>

          {qrVisible && qrEntries.length > 0 && (
            <div style={{ marginTop: '14px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
              {qrEntries.map((entry) => renderQrCard(entry))}
            </div>
          )}
        </div>
        )}

        <button
          type="button"
          onClick={() => setMoreOpen((v) => !v)}
          style={{
            ...BTN_STYLE,
            width: '100%',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: '12px 14px',
            borderRadius: 14,
            color: EMPHASIS,
            fontSize: 14,
            fontWeight: 700,
            cursor: 'pointer',
            marginBottom: moreOpen ? 14 : 0,
          }}
        >
          <span>More options</span>
          <ChevronDown size={18} style={{ transform: moreOpen ? 'rotate(180deg)' : 'none', transition: 'transform 0.15s' }} />
        </button>

        {moreOpen && (
          <>
        <div style={{ marginBottom: '20px', marginTop: 14 }}>
          <p style={{ fontSize: '13px', color: MUTED, margin: '0 0 8px' }}>Tag who you&apos;re sharing with (for tracking)</p>
          <input
            value={directIdentifier}
            onChange={e => setDirectIdentifier(e.target.value)}
            placeholder="e.g., John Smith, Buyer Nickname"
            style={{ ...INPUT_STYLE, width: '100%', padding: '12px 14px', borderRadius: '12px', color: INK, fontSize: '13px', outline: 'none', boxSizing: 'border-box' }}
          />
        </div>

        <div style={{ marginBottom: '20px' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '14px' }}>
            <ShareSectionHeader icon={Share2} label="Social" />
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <span style={{ fontSize: '13px', color: MUTED }}>Auto share</span>
              <button
                type="button"
                onClick={toggleAutoShare}
                style={{ width: '44px', height: '24px', borderRadius: '12px', background: autoShare ? EMPHASIS : '#E2E8F0', border: 'none', cursor: 'pointer', position: 'relative', flexShrink: 0 }}
              >
                <div style={{ position: 'absolute', top: '2px', width: '20px', height: '20px', borderRadius: '50%', background: 'white', boxShadow: '0 1px 3px rgba(15,23,42,0.2)', left: autoShare ? '22px' : '2px' }} />
              </button>
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '8px' }}>
            {PLATFORMS.map(({ id, label, Icon }) => (
              <button
                key={id}
                type="button"
                onClick={() => socialShare(id)}
                aria-label={label}
                style={{ ...BTN_STYLE, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '6px', padding: '12px 8px', borderRadius: '12px', cursor: 'pointer', color: EMPHASIS, fontSize: '11px', fontWeight: 600 }}
              >
                <span style={{ width: '36px', height: '36px', borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, border: `1px solid ${BORDER}` }}>
                  <Icon />
                </span>
              </button>
            ))}
          </div>
        </div>

        <div style={{ borderTop: `1px solid ${BORDER}`, marginBottom: '20px' }} />

        <div>
          <ShareSectionHeader icon={Mail} label="Invite by email" />
          <div style={{ marginBottom: 12 }} />

          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            {contacts.map((c, i) => (
              <div key={i} style={{ ...INPUT_STYLE, display: 'flex', alignItems: 'center', gap: '10px', padding: '12px 14px', borderRadius: '12px' }}>
                <Mail size={15} color="#94A3B8" style={{ flexShrink: 0 }} />
                <input
                  value={c}
                  onChange={e => setContacts(prev => prev.map((x, idx) => idx === i ? e.target.value : x))}
                  placeholder="buyer@email.com"
                  style={{ flex: 1, background: 'none', border: 'none', color: INK, fontSize: '13px', outline: 'none' }}
                />
              </div>
            ))}
            <button
              type="button"
              onClick={() => setContacts(c => [...c, ''])}
              style={{ display: 'flex', alignItems: 'center', gap: '6px', background: 'none', border: 'none', cursor: 'pointer', color: INK, fontSize: '13px', fontWeight: 600, padding: '4px 0' }}
            >
              <Plus size={14} /> Add another
            </button>
          </div>

          <button
            type="button"
            onClick={sendInvites}
            disabled={sending || !contacts.some(c => c.includes('@'))}
            style={{ width: '100%', marginTop: '16px', padding: '14px', borderRadius: '999px', background: INK, border: 'none', color: 'white', fontSize: '15px', fontWeight: 700, cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px', opacity: (sending || !contacts.some(c => c.includes('@'))) ? 0.45 : 1 }}
          >
            {sending ? <><Loader2 size={16} style={{ animation: 'spin 1s linear infinite' }} /> Sending...</>
              : sent ? <><Check size={16} /> Invites Sent!</>
              : <><Send size={16} /> Send Invites</>}
          </button>
        </div>
          </>
        )}
      </div>

      <style>{`
        @keyframes spin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }
        @keyframes hapstr-copy-pulse {
          0%, 100% { transform: scale(1); opacity: 1; }
          50% { transform: scale(1.02); opacity: 0.9; }
        }
        .hapstr-copy-pulse { animation: hapstr-copy-pulse 1.2s ease-in-out 2; }
        @media (prefers-reduced-motion: reduce) { .hapstr-copy-pulse { animation: none; } }
        .hapstr-share-scroll {
          scrollbar-width: none;
          -ms-overflow-style: none;
        }
        .hapstr-share-scroll::-webkit-scrollbar {
          width: 0;
          height: 0;
          display: none;
        }
      `}</style>
    </div>
  );
}

export default function ShareModal({ showcase, onClose, initialQr = false }) {
  useEffect(() => {
    const prevOverflow = document.body.style.overflow;
    const prevPadding = document.body.style.paddingRight;
    const scrollbarGap = window.innerWidth - document.documentElement.clientWidth;
    document.body.style.overflow = 'hidden';
    if (scrollbarGap > 0) document.body.style.paddingRight = `${scrollbarGap}px`;
    return () => {
      document.body.style.overflow = prevOverflow;
      document.body.style.paddingRight = prevPadding;
    };
  }, []);

  return createPortal(
    <div
      className="fixed inset-0 z-[300] flex items-end justify-center bg-slate-900/45 backdrop-blur-sm p-0 md:items-center md:p-4"
      onClick={(e) => { if (e.target === e.currentTarget) onClose?.(); }}
    >
      <div
        style={{
          ...MODAL_BG,
          width: '100%',
          maxWidth: '480px',
          maxHeight: 'min(92dvh, 720px)',
          overflow: 'hidden',
          display: 'flex',
          flexDirection: 'column',
        }}
        className="rounded-t-[16px] md:rounded-[22px]"
        onClick={(e) => e.stopPropagation()}
      >
        <ShareShowcasePanel showcase={showcase} onClose={onClose} showClose initialQr={initialQr} />
      </div>
    </div>,
    document.body,
  );
}