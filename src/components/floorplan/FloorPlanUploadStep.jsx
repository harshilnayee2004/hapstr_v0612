import { useRef, useState } from 'react';
import { Upload, FileImage, Loader2, CheckCircle2, Box, Boxes } from 'lucide-react';
import { base44 } from '@/api/base44Client';
import { toast } from '@/components/ui/use-toast';
import FloorPlanModel3D from '@/components/floorplan/FloorPlanModel3D';
import { vectorizeFloorPlan } from '@/lib/floorPlanVectorizer';

const ACCEPTED = '.png,.jpg,.jpeg';
const IMAGE_RE = /\.(png|jpe?g)$/i;

export default function FloorPlanUploadStep({ floorPlan, setFloorPlan, onNext }) {
  const [uploading, setUploading] = useState(false);
  const [extracting, setExtracting] = useState(false);
  const [geometry, setGeometry] = useState(null);
  const inputRef = useRef(null);
  const [dragOver, setDragOver] = useState(false);

  async function vectorize(url) {
    setExtracting(true);
    setGeometry(null);
    try {
      const res = await vectorizeFloorPlan(url);
      if (res && Array.isArray(res.walls) && res.walls.length) {
        setGeometry(res);
      } else {
        throw new Error('No walls detected');
      }
    } catch (e) {
      toast({ title: 'Could not build 3D model', description: e.message || 'Please try another floor plan image.' });
      setGeometry(null);
    } finally {
      setExtracting(false);
    }
  }

  async function handleFile(file) {
    if (!file) return;
    if (!IMAGE_RE.test(file.name) && !/^image\//.test(file.type || '')) {
      toast({ title: 'Unsupported file', description: 'Please upload a PNG or JPG of your 2D floor plan.' });
      return;
    }
    setUploading(true);
    try {
      const { file_url } = await base44.integrations.Core.UploadFile({ file });
      setFloorPlan({ name: file.name, url: file_url, type: file.type });
      setGeometry(null);
      vectorize(file_url);
    } catch (e) {
      toast({ title: 'Upload failed', description: e.message || 'Please try again.' });
    } finally {
      setUploading(false);
    }
  }

  const ready = floorPlan?.url && !extracting && !!geometry;

  return (
    <div className="max-w-2xl mx-auto text-center">
      <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-bold uppercase tracking-widest bg-pink-50 text-pink-600 border border-pink-200 mb-5">
        Step 1 of 3
      </div>
      <h2 className="text-2xl md:text-3xl font-bold text-black" style={{ fontFamily: "'Lora', serif" }}>
        Upload your 3D floor plan
      </h2>
      <p className="mt-2 text-sm text-gray-500">
        Drop a PNG or JPG of a 2D floor plan. We'll vectorize every wall line directly from the drawing and extrude it into a real 3D model — no redesign, no room guessing.
      </p>

      <div
        onClick={() => !uploading && !extracting && inputRef.current?.click()}
        onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
        onDragLeave={() => setDragOver(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragOver(false);
          handleFile(e.dataTransfer.files?.[0]);
        }}
        className={`mt-7 cursor-pointer rounded-2xl border-2 border-dashed p-10 transition-colors ${
          dragOver ? 'border-pink-500 bg-pink-50' : 'border-gray-200 hover:border-pink-300 bg-gray-50/50'
        }`}
      >
        <input
          ref={inputRef}
          type="file"
          accept={ACCEPTED}
          className="hidden"
          onChange={(e) => handleFile(e.target.files?.[0])}
        />
        {!floorPlan?.url ? (
          <div className="flex flex-col items-center gap-3">
            <div className="w-14 h-14 rounded-full bg-pink-100 flex items-center justify-center">
              <Upload className="w-6 h-6 text-pink-600" />
            </div>
            <p className="font-semibold text-gray-700">
              {uploading ? 'Uploading…' : 'Click to upload or drag & drop'}
            </p>
            <p className="text-xs text-gray-400">Supported: PNG, JPG (a 2D floor plan image)</p>
          </div>
        ) : (
          <div className="flex flex-col items-center gap-4">
            <div className="w-14 h-14 rounded-full bg-emerald-100 flex items-center justify-center">
              {extracting ? <Loader2 className="w-6 h-6 text-emerald-600 animate-spin" /> : <CheckCircle2 className="w-6 h-6 text-emerald-600" />}
            </div>
            <div>
              <div className="flex items-center justify-center gap-2 text-sm font-semibold text-gray-800">
                <FileImage className="w-4 h-4 text-gray-500" />
                <span className="max-w-xs truncate">{floorPlan.name}</span>
              </div>
              <p className="mt-1 text-xs text-gray-400">{extracting ? 'Vectorizing wall lines…' : 'Floor plan ready'}</p>
            </div>
            <div className={`text-sm font-semibold flex items-center gap-2 ${extracting ? 'text-amber-600' : 'text-emerald-600'}`}>
              {extracting ? (
                <><Loader2 className="w-4 h-4 animate-spin" /> Tracing every wall from the drawing…</>
              ) : (
                <><Box className="w-4 h-4" /> {wallsLabelCount(geometry)} walls extruded</>
              )}
            </div>
          </div>
        )}
      </div>

      {floorPlan?.url && (
        <div className="mt-8 text-left">
          <div className="flex items-center gap-2 mb-3 justify-center">
            <Boxes className="w-4 h-4 text-pink-600" />
            <span className="text-sm font-bold text-gray-800">
              {extracting ? 'Vectorizing & extruding walls…' : 'Your 3D model (CAD extrusion of the plan)'}
            </span>
          </div>
          <div className="rounded-2xl border border-gray-200 bg-gray-50/50 overflow-hidden min-h-[240px] flex items-center justify-center">
            {extracting ? (
              <div className="flex flex-col items-center gap-3 py-12 w-full">
                <Loader2 className="w-6 h-6 text-pink-600 animate-spin" />
                <p className="text-xs text-gray-500">Detecting wall lines & extruding the 3D model…</p>
                <div className="w-2/3 max-w-sm h-1.5 rounded-full bg-gray-200 overflow-hidden">
                  <div className="h-full bg-pink-500 animate-pulse" style={{ width: '70%' }} />
                </div>
              </div>
            ) : geometry ? (
              <div className="relative w-full h-[420px]">
                <FloorPlanModel3D imageUrl={floorPlan.url} geometry={geometry} className="w-full h-full" />
                <div className="absolute bottom-2 right-2 px-2.5 py-1 rounded-full bg-black/70 text-white text-[10px] font-semibold tracking-wide pointer-events-none">
                  Drag to orbit · scroll to zoom · right-drag to pan
                </div>
              </div>
            ) : (
              <p className="py-12 text-xs text-gray-400">3D model could not be built. Try another floor plan image.</p>
            )}
          </div>
        </div>
      )}

      <button
        type="button"
        disabled={!ready}
        onClick={onNext}
        className="mt-7 inline-flex items-center justify-center gap-2 px-8 py-3 rounded-lg text-sm font-bold text-white transition-opacity disabled:opacity-40 hover:opacity-90"
        style={{ background: '#ff0055' }}
      >
        Next: Upload room photos →
      </button>
    </div>
  );
}

function wallsLabelCount(g) {
  const n = g?.walls?.length || 0;
  return n;
}