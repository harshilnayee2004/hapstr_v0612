import { useEffect, useState } from 'react';
import { Check, Copy, Download, Loader2, QrCode, X } from 'lucide-react';
import QRCode from 'qrcode';
import { base44 } from '@/api/base44Client';
import { openHouseQrUrl } from '@/lib/openHouseNavigation';
import { toast } from '@/components/ui/use-toast';

export default function OpenHouseShareModal({ openHouse, showcase, onClose, onUpdated }) {
  const [copied, setCopied] = useState(false);
  const [qrDataUrl, setQrDataUrl] = useState('');
  const [ending, setEnding] = useState(false);
  const [reactivating, setReactivating] = useState(false);

  const url = openHouseQrUrl(openHouse?.share_token);
  const isEnded = openHouse?.status === 'ended';

  useEffect(() => {
    let cancelled = false;
    async function buildQr() {
      if (!url) return;
      try {
        const dataUrl = await QRCode.toDataURL(url, {
          width: 512,
          margin: 2,
          color: { dark: '#14141f', light: '#ffffff' },
        });
        if (!cancelled) setQrDataUrl(dataUrl);
      } catch {
        if (!cancelled) setQrDataUrl('');
      }
    }
    buildQr();
    return () => { cancelled = true; };
  }, [url]);

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') onClose?.();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const handleCopy = async () => {
    if (!url) return;
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
      toast({ title: 'Link copied' });
    } catch {
      toast({ title: 'Could not copy link', variant: 'destructive' });
    }
  };

  const handleDownload = () => {
    if (!qrDataUrl) return;
    const a = document.createElement('a');
    a.href = qrDataUrl;
    a.download = `open-house-${openHouse?.share_token || 'qr'}.png`;
    a.click();
  };

  const handleEnd = async () => {
    if (!openHouse?.id) return;
    setEnding(true);
    try {
      const updated = await base44.entities.OpenHouse.update(openHouse.id, { status: 'ended' });
      onUpdated?.(updated || { ...openHouse, status: 'ended' });
      toast({ title: 'Open house ended' });
    } catch (err) {
      toast({
        title: 'Could not end open house',
        description: err?.message || 'Sign in as the listing owner to manage status.',
        variant: 'destructive',
      });
    } finally {
      setEnding(false);
    }
  };

  const handleReactivate = async () => {
    if (!openHouse?.id) return;
    setReactivating(true);
    try {
      const updated = await base44.entities.OpenHouse.update(openHouse.id, { status: 'active' });
      onUpdated?.(updated || { ...openHouse, status: 'active' });
      toast({ title: 'Open house reactivated' });
    } catch (err) {
      toast({
        title: 'Could not reactivate',
        description: err?.message || 'Sign in as the listing owner to manage status.',
        variant: 'destructive',
      });
    } finally {
      setReactivating(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4" style={{ background: 'rgba(0,0,0,0.72)' }}>
      <div
        className="w-full max-w-md rounded-2xl overflow-hidden"
        style={{ backgroundColor: '#F6F1EA', border: '1px solid #E4DCD2' }}
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-[#E4DCD2]">
          <div className="min-w-0">
            <p className="text-[11px] uppercase tracking-[0.16em] text-[#1A1A2E] font-semibold">Open House</p>
            <h2 className="text-base font-semibold text-[#1A1A2E] truncate">
              {showcase?.address || openHouse?.title || showcase?.title || 'Photo wall'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg text-[#8A847C] hover:text-[#1A1A2E] hover:bg-white"
            aria-label="Close"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="px-5 py-5 space-y-4">
          <p className="text-sm text-[#6F6A63]">
            Print this QR at the open house. Guests land on a live photo wall for this listing.
          </p>

          <div className="flex justify-center">
            <div className="rounded-2xl bg-white p-3">
              {qrDataUrl ? (
                <img src={qrDataUrl} alt="Open house QR code" className="w-48 h-48" />
              ) : (
                <div className="w-48 h-48 flex items-center justify-center text-zinc-400">
                  <QrCode className="w-10 h-10" />
                </div>
              )}
            </div>
          </div>

          <div className="rounded-xl border border-[#E4DCD2] bg-white px-3 py-2.5 font-mono text-xs break-all text-[#6F6A63]">
            {url}
          </div>

          <div className="flex gap-2">
            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl border border-[#E4DCD2] bg-white py-2.5 text-sm font-semibold text-[#1A1A2E] hover:bg-[#F6F1EA]"
            >
              {copied ? <Check className="h-4 w-4 text-emerald-600" /> : <Copy className="h-4 w-4" />}
              {copied ? 'Copied' : 'Copy link'}
            </button>
            <button
              type="button"
              onClick={handleDownload}
              disabled={!qrDataUrl}
              className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-[#1A1A2E] py-2.5 text-sm font-semibold text-[#F6F1EA] hover:bg-[#2A2A3C] disabled:opacity-50"
            >
              <Download className="w-4 h-4" />
              Download QR
            </button>
          </div>

          <div className="pt-1 flex items-center justify-between gap-3">
            <span className={`text-xs font-semibold ${isEnded ? 'text-amber-700' : 'text-emerald-700'}`}>
              {isEnded ? 'Ended' : 'Active'}
            </span>
            {isEnded ? (
              <button
                type="button"
                onClick={handleReactivate}
                disabled={reactivating}
                className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-[#E4DCD2] bg-white px-3 text-xs font-semibold text-[#1A1A2E] hover:bg-[#F6F1EA] disabled:opacity-60"
              >
                {reactivating ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : null}
                Reactivate
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  if (!window.confirm('End this open house? Guests can still open existing folders.')) return;
                  handleEnd();
                }}
                disabled={ending}
                className="inline-flex min-h-9 items-center gap-1.5 rounded-lg bg-rose-600 px-3 text-xs font-semibold text-white hover:bg-rose-700 disabled:opacity-60"
              >
                {ending ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : null}
                End open house
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
