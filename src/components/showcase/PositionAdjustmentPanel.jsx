import { useState } from 'react';
import {
  Move, RotateCcw, Maximize2, ChevronUp, ChevronDown,
  ArrowUp, ArrowDown, ArrowLeft, ArrowRight,
  RefreshCw, Save, X, Loader2
} from 'lucide-react';

const TOOLS = [
  { id: 'move',      label: 'Move',      icon: Move },
  { id: 'rotate',    label: 'Rotate',    icon: RotateCcw },
  { id: 'scale',     label: 'Scale',     icon: Maximize2 },
  { id: 'elevation', label: 'Elevation', icon: ChevronUp },
];

function metersToLatDeg(m) { return m / 111320; }
function metersToLngDeg(m, lat) { return m / (111320 * Math.cos((lat * Math.PI) / 180)); }

export default function PositionAdjustmentPanel({
  editPosition, originalPosition, activeTool, onToolChange,
  onChange, onSave, onCancel, isSaving, inline = false,
}) {
  const [moveStep, setMoveStep] = useState(1);
  const [panelOpen, setPanelOpen] = useState(false);

  if (!editPosition) return null;

  const move = (dir) => {
    const lat = editPosition.lat || 0;
    const dlat = metersToLatDeg(moveStep);
    const dlng = metersToLngDeg(moveStep, lat);
    const deltas = { N: [dlat, 0], S: [-dlat, 0], E: [0, dlng], W: [0, -dlng] };
    const [dLat, dLng] = deltas[dir];
    onChange(prev => ({ ...prev, lat: prev.lat + dLat, lng: prev.lng + dLng }));
  };
  const rotate = (d) => onChange(prev => ({ ...prev, rotation: +(((prev.rotation || 0) + d + 360) % 360).toFixed(1) }));
  const scaleBy = (d) => onChange(prev => ({ ...prev, scale: +Math.max(0.1, Math.min(10, (prev.scale || 1) + d)).toFixed(2) }));
  const elevate = (d) => onChange(prev => ({ ...prev, elevationOffset: +((prev.elevationOffset || 0) + d).toFixed(2) }));

  const handleReset = () => {
    if (originalPosition) onChange(() => ({ ...originalPosition }));
  };

  // Row of a decrement / increment pair, e.g. "-10m" / "+10m"
  const StepRow = ({ amount, suffix, onStep }) => (
    <div className="grid grid-cols-2 gap-2">
      <button onClick={() => onStep(-amount)}
        className="flex items-center justify-center gap-1 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-white text-sm transition-colors">
        <ChevronDown className="w-3.5 h-3.5" /> -{amount}{suffix}
      </button>
      <button onClick={() => onStep(amount)}
        className="flex items-center justify-center gap-1 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-white text-sm transition-colors">
        <ChevronUp className="w-3.5 h-3.5" /> +{amount}{suffix}
      </button>
    </div>
  );

  const toolMeta = {
    move:      { label: 'Move',      value: `${moveStep}m / step`,                             color: 'text-blue-300' },
    rotate:    { label: 'Rotate',    value: `${(editPosition.rotation || 0).toFixed(1)}°`,      color: 'text-blue-300' },
    scale:     { label: 'Scale',     value: `${((editPosition.scale || 1) * 100).toFixed(0)}%`, color: 'text-amber-300' },
    elevation: { label: 'Elevation', value: `${(editPosition.elevationOffset || 0).toFixed(1)}m`, color: 'text-primary' },
  }[activeTool];

  const handleToolClick = (id) => {
    if (activeTool === id && panelOpen) {
      setPanelOpen(false);
    } else {
      onToolChange(id);
      setPanelOpen(true);
    }
  };

  return (
    <div className={inline ? 'w-full' : 'absolute left-4 top-1/2 -translate-y-1/2 z-30'}>
      <div className="flex items-start gap-3">
        {/* Vertical tool nav */}
        <div className="flex flex-col gap-2">
          {TOOLS.map(({ id, label, icon: Icon }) => (
            <button key={id} onClick={() => handleToolClick(id)}
              className={`flex flex-col items-center gap-1 w-16 py-2.5 rounded-2xl backdrop-blur-xl border transition-all ${
                activeTool === id && panelOpen
                  ? 'bg-primary border-primary text-white shadow-lg shadow-primary/30'
                  : 'bg-slate-900/90 border-white/10 text-white/70 hover:text-white hover:bg-slate-800/90'
              }`}>
              <Icon className="w-4 h-4" />
              <span className="text-[11px] font-medium">{label}</span>
            </button>
          ))}
          <button onClick={handleReset}
            className="flex flex-col items-center gap-1 w-16 py-2.5 rounded-2xl backdrop-blur-xl border border-white/10 bg-slate-900/90 text-white/70 hover:text-white hover:bg-slate-800/90 transition-all">
            <RefreshCw className="w-4 h-4" />
            <span className="text-[11px] font-medium">Reset</span>
          </button>
        </div>

        {/* Floating step / value card — only shown once a tool is clicked */}
        {panelOpen && (
        <div className="w-56 bg-slate-900/95 backdrop-blur-xl border border-white/10 rounded-2xl overflow-hidden shadow-2xl">
          <div className="px-4 pt-3 pb-2 text-center">
            <p className="text-[10px] font-bold uppercase tracking-widest text-white/50">{toolMeta.label}</p>
            <p className={`text-2xl font-bold font-mono ${toolMeta.color}`}>{toolMeta.value}</p>
          </div>

          <div className="px-4 pb-3 space-y-2">
            {activeTool === 'move' && (
              <>
                <div className="flex justify-center py-1">
                  <div className="grid grid-cols-3 gap-1 w-24">
                    <div /><button onClick={() => move('N')} className="p-2 bg-white/10 hover:bg-white/20 rounded-lg flex items-center justify-center transition-colors"><ArrowUp className="w-3.5 h-3.5 text-white" /></button><div />
                    <button onClick={() => move('W')} className="p-2 bg-white/10 hover:bg-white/20 rounded-lg flex items-center justify-center transition-colors"><ArrowLeft className="w-3.5 h-3.5 text-white" /></button>
                    <div className="flex items-center justify-center"><div className="w-2 h-2 rounded-full bg-primary" /></div>
                    <button onClick={() => move('E')} className="p-2 bg-white/10 hover:bg-white/20 rounded-lg flex items-center justify-center transition-colors"><ArrowRight className="w-3.5 h-3.5 text-white" /></button>
                    <div /><button onClick={() => move('S')} className="p-2 bg-white/10 hover:bg-white/20 rounded-lg flex items-center justify-center transition-colors"><ArrowDown className="w-3.5 h-3.5 text-white" /></button><div />
                  </div>
                </div>
                <div className="grid grid-cols-3 gap-1">
                  {[0.5, 1, 5].map(v => (
                    <button key={v} onClick={() => setMoveStep(v)}
                      className={`py-1 rounded-lg text-xs transition-colors ${moveStep === v ? 'bg-primary text-white font-bold' : 'bg-white/10 text-white/60 hover:text-white'}`}>
                      {v}m
                    </button>
                  ))}
                </div>
              </>
            )}

            {activeTool === 'rotate' && (
              <>
                <StepRow amount={45} suffix="°" onStep={rotate} />
                <StepRow amount={15} suffix="°" onStep={rotate} />
                <StepRow amount={5} suffix="°" onStep={rotate} />
                <StepRow amount={1} suffix="°" onStep={rotate} />
              </>
            )}

            {activeTool === 'scale' && (
              <>
                <StepRow amount={0.25} suffix="x" onStep={scaleBy} />
                <StepRow amount={0.1} suffix="x" onStep={scaleBy} />
                <StepRow amount={0.05} suffix="x" onStep={scaleBy} />
              </>
            )}

            {activeTool === 'elevation' && (
              <>
                <StepRow amount={10} suffix="m" onStep={elevate} />
                <StepRow amount={5} suffix="m" onStep={elevate} />
                <StepRow amount={1} suffix="m" onStep={elevate} />
                <StepRow amount={0.5} suffix="m" onStep={elevate} />
              </>
            )}
          </div>

          {/* Stats strip */}
          <div className="px-4 py-2 border-t border-white/10 flex flex-wrap gap-x-3 gap-y-1 font-mono text-[10px] text-white/40">
            <span>LAT <span className="text-white/70">{(editPosition.lat || 0).toFixed(5)}</span></span>
            <span>LNG <span className="text-white/70">{(editPosition.lng || 0).toFixed(5)}</span></span>
            <span>ROT <span className="text-blue-300">{(editPosition.rotation || 0).toFixed(1)}°</span></span>
            <span>SCALE <span className="text-amber-300">{((editPosition.scale || 1) * 100).toFixed(0)}%</span></span>
            <span>ELEV <span className="text-primary">{(editPosition.elevationOffset || 0).toFixed(2)}m</span></span>
          </div>

          {/* Actions */}
          <div className="px-4 py-2.5 border-t border-white/10 flex gap-2">
            <button onClick={onCancel}
              className="flex-1 flex items-center justify-center gap-1 px-3 py-1.5 bg-white/10 hover:bg-white/20 rounded-lg text-xs text-white transition-colors">
              <X className="w-3.5 h-3.5" /> Cancel
            </button>
            <button onClick={onSave} disabled={isSaving}
              className="flex-1 flex items-center justify-center gap-1 px-3 py-1.5 bg-primary hover:opacity-90 disabled:opacity-50 rounded-lg text-xs font-bold text-white transition-colors">
              {isSaving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
              Save
            </button>
          </div>
        </div>
        )}
      </div>
    </div>
  );
}