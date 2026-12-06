import { useState } from 'react';
import { Camera, X, Plus, Compass, RefreshCw, Loader2 } from 'lucide-react';
import { base44 } from '@/api/base44Client';
import { toast } from '@/components/ui/use-toast';
import RoomPanorama360 from '@/components/floorplan/RoomPanorama360';

const CATEGORIES = [
  { key: 'kitchen', label: 'Kitchen' },
  { key: 'living_room', label: 'Living Room' },
  { key: 'master_bedroom', label: 'Master Bedroom' },
  { key: 'bedroom', label: 'Bedroom' },
  { key: 'bathroom', label: 'Bathroom' },
  { key: 'garage', label: 'Garage' },
  { key: 'garden', label: 'Garden / Outdoor' },
  { key: 'home_office', label: 'Home Office' },
  { key: 'balcony', label: 'Balcony' },
  { key: 'other', label: 'Other' },
];

export default function CategoryPhotosStep({ photos, setPhotos, floorPlan, onNext, onBack }) {
  const [uploadingKey, setUploadingKey] = useState(null);
  const [pano, setPano] = useState({}); // key -> { generating, ts, sig }

  const sigOf = (imgs) => (imgs || []).map((i) => i.url).join('|');

  function generatePano(key) {
    const imgs = photos[key] || [];
    if (!imgs.length) return;
    const sig = sigOf(imgs);
    setPano((p) => ({ ...p, [key]: { generating: true } }));
    // build the 360° view straight from the user's source photos (original perspective preserved)
    setTimeout(() => setPano((p) => ({ ...p, [key]: { generating: false, ts: Date.now(), sig } })), 700);
  }

  async function handleUpload(key, files) {
    if (!files?.length) return;
    setUploadingKey(key);
    try {
      const uploaded = await Promise.all(
        Array.from(files).map((file) => base44.integrations.Core.UploadFile({ file })),
      );
      setPhotos((prev) => ({
        ...prev,
        [key]: [...(prev[key] || []), ...uploaded.map((r, i) => ({ url: r.file_url, name: files[i].name }))],
      }));
      // photos changed → discard any previously generated panorama for this room
      setPano((p) => { if (!p[key]) return p; const n = { ...p }; delete n[key]; return n; });
    } catch (e) {
      toast({ title: 'Upload failed', description: e.message || 'Please try again.' });
    } finally {
      setUploadingKey(null);
    }
  }

  function removePhoto(key, idx) {
    setPhotos((prev) => ({ ...prev, [key]: prev[key].filter((_, i) => i !== idx) }));
    // photos changed → discard any previously generated panorama for this room
    setPano((p) => { if (!p[key]) return p; const n = { ...p }; delete n[key]; return n; });
  }

  const total = Object.values(photos).reduce((n, a) => n + a.length, 0);

  return (
    <div className="max-w-3xl mx-auto">
      <div className="text-center mb-7">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-bold uppercase tracking-widest bg-pink-50 text-pink-600 border border-pink-200 mb-4">
          Step 2 of 3
        </div>
        <h2 className="text-2xl md:text-3xl font-bold text-black" style={{ fontFamily: "'Lora', serif" }}>
          Add room photos by category
        </h2>
        <p className="mt-2 text-sm text-gray-500">
          Help buyers picture themselves living here. Add a few photos per room — we'll stitch them onto the 3D floor plan next.
        </p>
        {floorPlan?.name && (
        <p className="mt-2 text-xs text-gray-400">Floor plan: {floorPlan.name} · {total} photo{total === 1 ? '' : 's'} added</p>
        )}
        </div>

        {floorPlan?.url && (
        <div className="mb-6 rounded-xl border border-gray-200 bg-white p-4">
        <div className="flex items-center justify-between mb-2">
          <p className="text-xs font-bold uppercase tracking-wider text-gray-500">Floor plan from step 1</p>
          <span className="text-xs text-gray-400">Reference it as you categorize each room</span>
        </div>
        <div className="rounded-lg overflow-hidden border border-gray-100 bg-gray-50 flex items-center justify-center">
          <img src={floorPlan.url} alt={floorPlan.name || 'Floor plan'} className="w-full max-h-64 object-contain" />
        </div>
        </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {CATEGORIES.map((cat) => {
          const imgs = photos[cat.key] || [];
          return (
            <div key={cat.key} className="rounded-xl border border-gray-200 bg-white p-4">
              <div className="flex items-center justify-between mb-3">
                <p className="font-semibold text-gray-800 text-sm">{cat.label}</p>
                <span className="text-xs text-gray-400">{imgs.length}</span>
              </div>
              {imgs.length > 0 && (
                <div className="grid grid-cols-3 gap-2 mb-3">
                  {imgs.map((img, i) => (
                    <div key={i} className="relative aspect-square rounded-lg overflow-hidden bg-gray-100">
                      <img src={img.url} alt={img.name} className="w-full h-full object-cover" />
                      <button
                        type="button"
                        onClick={() => removePhoto(cat.key, i)}
                        className="absolute top-1 right-1 w-5 h-5 rounded-full bg-black/60 text-white flex items-center justify-center hover:bg-black/80"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
              <label className="flex items-center justify-center gap-2 cursor-pointer py-2.5 rounded-lg border border-dashed border-gray-300 text-xs font-semibold text-gray-500 hover:border-pink-400 hover:text-pink-600 transition-colors">
                {uploadingKey === cat.key ? (
                  <span className="text-pink-600">Uploading…</span>
                ) : (
                  <>
                    <Plus className="w-3.5 h-3.5" /> Add {imgCountLabel(imgs.length)}
                    <input
                      type="file"
                      accept="image/*"
                      multiple
                      className="hidden"
                      onChange={(e) => handleUpload(cat.key, e.target.files)}
                    />
                  </>
                )}
              </label>

              {imgs.length > 0 && (() => {
                const st = pano[cat.key];
                const ready = !!st?.ts && st.sig === sigOf(imgs);
                if (st?.generating) {
                  return (
                    <div className="mt-3 flex items-center justify-center gap-2 py-2.5 rounded-lg bg-pink-50 border border-pink-100 text-xs font-semibold text-pink-600">
                      <Loader2 className="w-3.5 h-3.5 animate-spin" /> Generating 360° panorama…
                    </div>
                  );
                }
                if (ready) {
                  return (
                    <div className="mt-3">
                      <div className="relative rounded-lg overflow-hidden border border-gray-200 bg-black" style={{ height: '11rem' }}>
                        <RoomPanorama360 key={st.ts} photos={st.url ? [{ url: st.url }] : imgs} />
                      </div>
                      <button
                        type="button"
                        onClick={() => generatePano(cat.key)}
                        className="mt-2 w-full flex items-center justify-center gap-2 py-2 rounded-lg text-xs font-bold border border-pink-200 text-pink-600 bg-pink-50 hover:bg-pink-100 transition-colors"
                      >
                        <RefreshCw className="w-3.5 h-3.5" /> Re-generate panorama
                      </button>
                    </div>
                  );
                }
                return (
                  <button
                    type="button"
                    onClick={() => generatePano(cat.key)}
                    className="mt-3 w-full flex items-center justify-center gap-2 py-2.5 rounded-lg text-xs font-bold text-white transition-opacity hover:opacity-90"
                    style={{ background: '#ff0055' }}
                  >
                    <Compass className="w-3.5 h-3.5" /> Generate 360° panorama
                  </button>
                );
              })()}
            </div>
          );
        })}
      </div>

      <div className="flex items-center justify-between mt-8">
        <button type="button" onClick={onBack} className="text-sm font-semibold text-gray-500 hover:text-gray-700">
          ← Back
        </button>
        <button
          type="button"
          disabled={total === 0}
          onClick={onNext}
          className="inline-flex items-center justify-center gap-2 px-8 py-3 rounded-lg text-sm font-bold text-white transition-opacity disabled:opacity-40 hover:opacity-90"
          style={{ background: '#ff0055' }}
        >
          {total === 0 ? (
            <>Add at least one photo</>
          ) : (
            <><Camera className="w-4 h-4" /> Stitch onto 3D floor plan →</>
          )}
        </button>
      </div>
    </div>
  );
}

function imgCountLabel(n) {
  if (n === 0) return 'photos';
  return 'more';
}