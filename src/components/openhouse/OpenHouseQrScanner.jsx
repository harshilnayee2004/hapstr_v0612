import { useRef, useState } from 'react';
import { X, ScanLine, Camera, Loader2, ImageUp } from 'lucide-react';
import { decodeQrFromFile } from '@/lib/qrDecode';

/**
 * QR scanner that uses the phone's native camera app (same flow as photo
 * capture) so it works in every browser, then decodes the QR with jsqr.
 * Tap "Take photo" → OS camera opens → snap the QR → we decode → onScan(text).
 */
export default function OpenHouseQrScanner({ open, onClose, onScan }) {
  const cameraInputRef = useRef(null);
  const galleryInputRef = useRef(null);
  const [decoding, setDecoding] = useState(false);
  const [message, setMessage] = useState(null);

  if (!open) return null;

  const decodeFile = async (file) => {
    if (!file) return;
    setDecoding(true);
    setMessage(null);
    try {
      const text = await decodeQrFromFile(file);
      if (text) {
        onScan?.(text);
        return;
      }
      setMessage('No QR code found in that photo. Try again — fill the frame with the code and hold steady.');
    } catch (err) {
      setMessage(err?.message || 'Could not read that image.');
    } finally {
      setDecoding(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-[#F6F1EA] text-[#1A1A2E]">
      <div className="flex items-center justify-between px-5 py-4">
        <p className="text-sm font-semibold flex items-center gap-2">
          <ScanLine className="w-4 h-4" />
          Scan the QR code
        </p>
        <button
          type="button"
          onClick={onClose}
          className="rounded-full border border-[#E4DCD2] bg-white p-2 hover:bg-[#1A1A2E]/5"
          aria-label="Close scanner"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <div className="flex flex-1 flex-col items-center justify-center gap-5 px-6 text-center">
        <div className="flex h-20 w-20 items-center justify-center rounded-3xl bg-[#1A1A2E]/10">
          <ScanLine className="h-9 w-9 text-[#1A1A2E]" />
        </div>
        <div className="max-w-xs">
          <p className="text-base font-semibold">Point your camera at the QR code</p>
          <p className="mt-1.5 text-xs text-[#6F6A63]">
            Tap below to open your camera and snap the QR code posted at the open house.
          </p>
        </div>

        {decoding ? (
          <div className="flex flex-col items-center gap-2 text-[#6F6A63]">
            <Loader2 className="h-6 w-6 animate-spin text-[#1A1A2E]" />
            <p className="text-xs">Decoding…</p>
          </div>
        ) : null}

        {message ? (
          <p className="max-w-xs text-xs text-[#6F6A63]">{message}</p>
        ) : null}
      </div>

      <div className="px-5 py-5 space-y-3">
        <input
          ref={cameraInputRef}
          type="file"
          accept="image/*"
          capture="environment"
          className="hidden"
          onChange={(e) => decodeFile(e.target.files?.[0])}
        />
        <input
          ref={galleryInputRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={(e) => decodeFile(e.target.files?.[0])}
        />
        <button
          type="button"
          disabled={decoding}
          onClick={() => cameraInputRef.current?.click()}
          className="w-full inline-flex items-center justify-center gap-2 rounded-2xl bg-[#1A1A2E] hover:bg-[#2A2A3C] text-[#F6F1EA] font-semibold py-3.5 disabled:opacity-50"
        >
          <Camera className="w-5 h-5" />
          Take photo of QR code
        </button>
        <button
          type="button"
          disabled={decoding}
          onClick={() => galleryInputRef.current?.click()}
          className="w-full inline-flex items-center justify-center gap-2 rounded-2xl border border-[#E4DCD2] px-4 py-3 text-[#1A1A2E] hover:bg-[#F6F1EA] disabled:opacity-50"
        >
          <ImageUp className="w-5 h-5" />
          Upload from gallery
        </button>
        <button
          type="button"
          onClick={onClose}
          className="w-full text-center text-sm text-[#6F6A63] hover:text-[#1A1A2E] pt-1"
        >
          Cancel
        </button>
      </div>
    </div>
  );
}