import { useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, Camera, Loader2, Plus, Sparkles, CheckCircle2, X, QrCode, FileText, Edit3, Zap } from 'lucide-react';
import { base44 } from '@/api/base44Client';
import { toast } from '@/components/ui/use-toast';
import { mintOpenHouseToken } from '@/lib/openHouseNavigation';
import { recordOpenHouseTour } from '@/lib/openHouseBuyer';
import { useAuth } from '@/lib/AuthContext';

const HOUSE_INFO_SCHEMA = {
  type: 'object',
  properties: {
    title: { type: 'string' },
    address: { type: 'string' },
    price: { type: 'string' },
    beds: { type: 'number' },
    baths: { type: 'number' },
    sqft: { type: 'number' },
    description: { type: 'string' },
    property_type: { type: 'string' },
    year_built: { type: 'number' },
    realtor_name: { type: 'string' },
    realtor_phone: { type: 'string' },
    realtor_email: { type: 'string' },
    realtor_license_info: { type: 'string' },
  },
};

function titleFromAddress(address) {
  if (!address) return 'Open House';
  const parts = address.split(',');
  return parts[0] ? `${parts[0].trim()} — Open House` : 'Open House';
}

export default function StartOpenHouseModal({ onClose }) {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [mode, setMode] = useState(null);
  const [flyerUrls, setFlyerUrls] = useState([]);
  const [uploadingFlyer, setUploadingFlyer] = useState(false);
  const [parsing, setParsing] = useState(false);
  const [parsedInfo, setParsedInfo] = useState(null);
  const [manualAddress, setManualAddress] = useState('');
  const [manualTitle, setManualTitle] = useState('');
  const [creating, setCreating] = useState(false);
  const flyerRef = useRef(null);

  // --- QR scanner ---
  const [qrSupported] = useState(() => typeof window !== 'undefined' && 'BarcodeDetector' in window);
  const [qrScanning, setQrScanning] = useState(false);
  const [qrError, setQrError] = useState(null);
  const videoRef = useRef(null);
  const qrStopRef = useRef(null);

  const startQrScan = async () => {
    setQrError(null);
    if (!qrSupported) return;
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
      setQrScanning(true);
      const detector = new window.BarcodeDetector({ formats: ['qr_code'] });
      let stopped = false;
      qrStopRef.current = () => { stopped = true; stream.getTracks().forEach((t) => t.stop()); };
      const scan = async () => {
        if (stopped) return;
        try {
          const barcodes = await detector.detect(videoRef.current);
          if (barcodes.length > 0) {
            const url = barcodes[0].rawValue;
            qrStopRef.current?.();
            setQrScanning(false);
            const match = url.match(/\/open-house\/([a-zA-Z0-9]+)/);
            if (match) { navigate(`/open-house/${match[1]}`); onClose(); }
            else { navigate(`/open-house/${url}`); onClose(); }
            return;
          }
        } catch { /* keep scanning */ }
        requestAnimationFrame(scan);
      };
      requestAnimationFrame(scan);
    } catch {
      setQrError('Could not access camera. Check permissions or use a flyer / manual entry.');
      setQrScanning(false);
    }
  };

  const stopQrScan = () => { qrStopRef.current?.(); setQrScanning(false); };

  // --- Flyer upload + parse ---
  const handleFlyerChange = async (e) => {
    const files = Array.from(e.target.files || []);
    if (flyerRef.current) flyerRef.current.value = '';
    if (!files.length) return;
    setUploadingFlyer(true);
    try {
      const uploaded = [];
      for (const file of files.slice(0, 3)) {
        const { file_url } = await base44.integrations.Core.UploadFile({ file });
        if (file_url) uploaded.push(file_url);
      }
      setFlyerUrls((prev) => [...prev, ...uploaded]);
    } catch {
      toast({ title: 'Upload failed', description: 'Could not upload flyer image.', variant: 'destructive' });
    } finally {
      setUploadingFlyer(false);
    }
  };

  const parseFlyers = async () => {
    if (!flyerUrls.length) return;
    setParsing(true);
    try {
      const result = await base44.integrations.Core.InvokeLLM({
        prompt: `Extract all property listing details from these open-house flyer images. Return title, address, asking price (as a string), beds, baths, sqft, description, property_type, year_built, and the listing agent's realtor_name, realtor_phone, realtor_email, realtor_license_info. Use null for any field not visible.`,
        file_urls: flyerUrls,
        response_json_schema: HOUSE_INFO_SCHEMA,
      });
      setParsedInfo(result && typeof result === 'object' ? result : {});
      toast({ title: 'Flyer parsed', description: 'Review the details, then start capturing.' });
    } catch {
      toast({ title: 'Could not parse flyer', description: 'Try manual entry instead.', variant: 'destructive' });
      setParsedInfo({});
    } finally {
      setParsing(false);
    }
  };

  // --- Create OpenHouse + navigate ---
  const createAndNavigate = async (address, title, extra = {}) => {
    setCreating(true);
    try {
      const finalTitle = title || titleFromAddress(address) || 'My Open House';
      const showcase = await base44.entities.Showcase.create({
        title: finalTitle,
        address: address || undefined,
        status: 'active',
        is_sample: false,
        ...extra,
      });
      const shareToken = mintOpenHouseToken();
      const oh = await base44.entities.OpenHouse.create({
        showcase_id: showcase.id,
        share_token: shareToken,
        title: finalTitle,
        status: 'active',
        ...(flyerUrls.length ? { flyers: flyerUrls } : {}),
      });
      recordOpenHouseTour(user, { token: shareToken, openHouse: oh, showcase }).catch(() => {});
      navigate(`/open-house/${shareToken}`);
      onClose();
    } catch (err) {
      toast({ title: 'Could not start open house', description: err?.message || 'Please try again.', variant: 'destructive' });
    } finally {
      setCreating(false);
    }
  };

  const startWithoutAddress = () => createAndNavigate('', 'My Open House');

  const handleStartFromFlyer = () => {
    const addr = parsedInfo?.address || '';
    const title = parsedInfo?.title || titleFromAddress(addr);
    const extra = {};
    if (parsedInfo?.price) extra.price = parsedInfo.price;
    if (parsedInfo?.beds != null) extra.beds = parsedInfo.beds;
    if (parsedInfo?.baths != null) extra.baths = parsedInfo.baths;
    if (parsedInfo?.sqft != null) extra.sqft = parsedInfo.sqft;
    if (parsedInfo?.description) extra.description = parsedInfo.description;
    if (parsedInfo?.property_type) extra.property_type = parsedInfo.property_type;
    if (parsedInfo?.year_built != null) extra.year_built = parsedInfo.year_built;
    if (parsedInfo?.realtor_name) extra.realtor_name = parsedInfo.realtor_name;
    if (parsedInfo?.realtor_phone) extra.realtor_phone = parsedInfo.realtor_phone;
    if (parsedInfo?.realtor_email) extra.realtor_email = parsedInfo.realtor_email;
    if (parsedInfo?.realtor_license_info) extra.realtor_license_info = parsedInfo.realtor_license_info;
    createAndNavigate(addr, title, extra);
  };

  const handleStartManual = () => {
    const addr = manualAddress.trim();
    if (!addr) {
      toast({ title: 'Address required', description: 'Enter the open house address to start.', variant: 'destructive' });
      return;
    }
    createAndNavigate(addr, manualTitle.trim() || titleFromAddress(addr));
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-end sm:items-center justify-center" onClick={onClose}>
      <div className="w-full sm:max-w-lg max-h-[92vh] overflow-y-auto rounded-t-3xl sm:rounded-3xl border border-border bg-card shadow-2xl" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between px-5 py-4 border-b border-border/60 sticky top-0 bg-card z-10">
          <div>
            <h2 className="text-lg font-display font-bold text-foreground">Start an open house</h2>
            <p className="text-xs text-muted-foreground mt-0.5">Add an address now, or start capturing and add it later</p>
          </div>
          <button type="button" onClick={onClose} className="p-1.5 rounded-lg hover:bg-secondary">
            <X className="w-4 h-4 text-muted-foreground" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          {!mode && (
            <div className="grid gap-3">
              <ModeOption icon={Zap} title="Start capturing now" subtitle="No address needed — add it later" highlight onClick={startWithoutAddress} disabled={creating} />
              {creating && <div className="flex items-center justify-center gap-2 text-sm text-muted-foreground"><Loader2 className="w-4 h-4 animate-spin" />Creating your open house…</div>}
              <ModeOption icon={QrCode} title="Scan QR code" subtitle="Scan a realtor's open-house QR code" onClick={() => { setMode('qr'); startQrScan(); }} />
              <ModeOption icon={FileText} title="Upload flyer" subtitle="Parse the address from an open-house flyer" onClick={() => setMode('flyer')} />
              <ModeOption icon={Edit3} title="Enter address manually" subtitle="Type the property address to start" onClick={() => setMode('manual')} />
            </div>
          )}

          {mode === 'qr' && (
            <div className="space-y-4">
              <BackButton onClick={() => { stopQrScan(); setMode(null); }} />
              {qrSupported ? (
                <div className="space-y-3">
                  <div className="relative rounded-2xl overflow-hidden bg-black aspect-square">
                    <video ref={videoRef} className="w-full h-full object-cover" playsInline muted />
                    {!qrScanning && <button type="button" onClick={startQrScan} className="absolute inset-0 flex items-center justify-center bg-black/60 text-[#1A1A2E] text-sm font-semibold">Tap to start scanning</button>}
                  </div>
                  {qrError && <p className="text-xs text-destructive">{qrError}</p>}
                  <p className="text-xs text-muted-foreground text-center">Point your camera at the realtor's QR code.</p>
                </div>
              ) : (
                <div className="rounded-2xl border border-dashed border-border p-6 text-center space-y-3">
                  <p className="text-sm text-muted-foreground">Your browser doesn't support QR scanning here. Scan the realtor's QR code with your phone camera — it'll open the open house directly.</p>
                  <button type="button" onClick={() => setMode('flyer')} className="text-sm text-primary font-semibold hover:underline">Use a flyer instead →</button>
                </div>
              )}
            </div>
          )}

          {mode === 'flyer' && (
            <div className="space-y-4">
              <BackButton onClick={() => { setParsedInfo(null); setMode(null); }} />
              <input ref={flyerRef} type="file" accept="image/*" multiple className="hidden" onChange={handleFlyerChange} />
              {flyerUrls.length === 0 ? (
                <button type="button" onClick={() => flyerRef.current?.click()} disabled={uploadingFlyer} className="w-full rounded-2xl border-2 border-dashed border-border p-8 flex flex-col items-center gap-3 hover:bg-secondary/50 disabled:opacity-50">
                  {uploadingFlyer ? <Loader2 className="w-8 h-8 text-primary animate-spin" /> : <Camera className="w-8 h-8 text-primary" />}
                  <div className="text-center">
                    <p className="text-sm font-medium text-foreground">Upload open-house flyer</p>
                    <p className="text-xs text-muted-foreground mt-1">Take a photo or choose from gallery</p>
                  </div>
                </button>
              ) : (
                <div className="space-y-3">
                  {flyerUrls.map((url, idx) => (
                    <img key={`${url}-${idx}`} src={url} alt={`Flyer ${idx + 1}`} className="w-full rounded-2xl border border-border" />
                  ))}
                  <button type="button" onClick={() => flyerRef.current?.click()} disabled={uploadingFlyer} className="w-full rounded-xl border border-dashed border-border p-3 flex items-center justify-center gap-2 text-sm text-muted-foreground hover:bg-secondary/50 disabled:opacity-50">
                    {uploadingFlyer ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
                    Add another flyer
                  </button>
                  {!parsedInfo && (
                    <button type="button" onClick={parseFlyers} disabled={parsing} className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-primary text-[#1A1A2E] font-semibold py-3 hover:bg-primary/90 disabled:opacity-50">
                      {parsing ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
                      Parse flyer details
                    </button>
                  )}
                </div>
              )}
              {parsedInfo && (
                <div className="space-y-3 rounded-2xl border border-border bg-secondary/30 p-4">
                  <div className="flex items-center gap-2 text-sm font-semibold text-foreground">
                    <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                    Review parsed details
                  </div>
                  <DetailRow label="Title" value={parsedInfo.title} />
                  <DetailRow label="Address" value={parsedInfo.address} />
                  <DetailRow label="Price" value={parsedInfo.price} />
                  <DetailRow label="Beds" value={parsedInfo.beds} />
                  <DetailRow label="Baths" value={parsedInfo.baths} />
                  <DetailRow label="Sq Ft" value={parsedInfo.sqft} />
                  <DetailRow label="Agent" value={parsedInfo.realtor_name} />
                  <button type="button" onClick={handleStartFromFlyer} disabled={creating || !parsedInfo.address} className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-primary text-[#1A1A2E] font-semibold py-3 hover:bg-primary/90 disabled:opacity-50">
                    {creating ? <Loader2 className="w-4 h-4 animate-spin" /> : <ArrowRight className="w-4 h-4" />}
                    Start capturing photos & videos
                  </button>
                </div>
              )}
            </div>
          )}

          {mode === 'manual' && (
            <div className="space-y-4">
              <BackButton onClick={() => setMode(null)} />
              <div>
                <label className="block text-xs font-medium text-muted-foreground mb-1">Property address *</label>
                <input type="text" value={manualAddress} onChange={(e) => setManualAddress(e.target.value)} placeholder="e.g. 123 Main St, San Francisco, CA" className="w-full px-3 py-2.5 text-sm bg-secondary border border-border rounded-lg text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-primary" />
              </div>
              <div>
                <label className="block text-xs font-medium text-muted-foreground mb-1">Title (optional)</label>
                <input type="text" value={manualTitle} onChange={(e) => setManualTitle(e.target.value)} placeholder="e.g. Sunday Open House" className="w-full px-3 py-2.5 text-sm bg-secondary border border-border rounded-lg text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-primary" />
              </div>
              <button type="button" onClick={handleStartManual} disabled={creating || !manualAddress.trim()} className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-primary text-[#1A1A2E] font-semibold py-3 hover:bg-primary/90 disabled:opacity-50">
                {creating ? <Loader2 className="w-4 h-4 animate-spin" /> : <ArrowRight className="w-4 h-4" />}
                Start capturing photos & videos
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function ModeOption({ icon: Icon, title, subtitle, onClick, highlight, disabled }) {
  return (
    <button type="button" onClick={onClick} disabled={disabled} className={`w-full rounded-2xl border p-4 flex items-center gap-4 text-left transition-colors disabled:opacity-50 ${highlight ? 'border-primary bg-primary/5 hover:bg-primary/10' : 'border-border bg-secondary/30 hover:bg-secondary hover:border-primary/40'}`}>
      <div className={`w-12 h-12 rounded-xl flex items-center justify-center shrink-0 ${highlight ? 'bg-primary text-[#1A1A2E]' : 'bg-primary/10'}`}>
        <Icon className="w-6 h-6 text-primary" />
      </div>
      <div className="min-w-0">
        <p className="text-sm font-semibold text-foreground">{title}</p>
        <p className="text-xs text-muted-foreground mt-0.5">{subtitle}</p>
      </div>
      <ArrowRight className="w-4 h-4 text-muted-foreground shrink-0 ml-auto" />
    </button>
  );
}

function BackButton({ onClick }) {
  return <button type="button" onClick={onClick} className="text-xs text-muted-foreground hover:text-foreground">← Back</button>;
}

function DetailRow({ label, value }) {
  if (value == null || value === '') return null;
  return (
    <div className="flex items-start justify-between gap-3 rounded-lg border border-border/60 bg-background px-3 py-2">
      <span className="text-[11px] uppercase tracking-wider text-muted-foreground shrink-0 pt-0.5">{label}</span>
      <span className="text-sm text-foreground text-right break-words">{String(value)}</span>
    </div>
  );
}