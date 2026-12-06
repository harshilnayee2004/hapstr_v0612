import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, RotateCcw, Sparkles } from 'lucide-react';
import {
  getLandingDesignVersion,
  LANDING_DESIGN_EVENT,
  LANDING_DESIGN_LABELS,
  setLandingDesignVersion,
} from '@/lib/landingDesignVersion';

export default function DevLandingDesign() {
  const navigate = useNavigate();
  const [version, setVersion] = useState(getLandingDesignVersion);

  useEffect(() => {
    const sync = () => setVersion(getLandingDesignVersion());
    window.addEventListener(LANDING_DESIGN_EVENT, sync);
    return () => window.removeEventListener(LANDING_DESIGN_EVENT, sync);
  }, []);

  const applyVersion = (next) => {
    setLandingDesignVersion(next);
    setVersion(next);
  };

  const isMerged = version === 'merged';

  return (
    <div className="min-h-screen bg-[#F5F0E8] px-6 py-10" style={{ fontFamily: "'Inter', sans-serif" }}>
      <div className="max-w-xl mx-auto">
        <Link
          to="/"
          className="inline-flex items-center gap-2 text-sm text-gray-500 hover:text-gray-800 mb-8"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to landing page
        </Link>

        <div className="rounded-3xl border border-black/8 bg-white p-8 shadow-lg">
          <p className="text-xs font-bold uppercase tracking-widest mb-2" style={{ color: '#1A1A2E' }}>
            Design control
          </p>
          <h1 className="text-2xl font-semibold text-gray-900 mb-2">Landing page layout</h1>
          <p className="text-sm text-gray-500 mb-6 leading-relaxed">
            Switch between layouts here. This panel is not shown on the public landing page.
          </p>

          <div className="rounded-2xl bg-gray-50 border border-black/5 px-4 py-3 mb-6">
            <p className="text-[10px] font-bold uppercase tracking-widest text-gray-400 mb-1">Active layout</p>
            <p className="text-sm font-medium text-gray-800">{LANDING_DESIGN_LABELS[version]}</p>
          </div>

          <div className="space-y-3">
            <button
              type="button"
              onClick={() => applyVersion('merged')}
              disabled={isMerged}
              className="w-full flex items-center justify-center gap-2 px-5 py-3.5 rounded-2xl text-sm font-semibold text-white transition-all disabled:opacity-50 disabled:cursor-not-allowed hover:opacity-90"
              style={{ background: '#1A1A2E' }}
            >
              <Sparkles className="w-4 h-4" />
              Use merged Decision Journey
            </button>

            <button
              type="button"
              onClick={() => applyVersion('separate-problem')}
              disabled={!isMerged}
              className="w-full flex items-center justify-center gap-2 px-5 py-3.5 rounded-2xl text-sm font-semibold border-2 transition-all disabled:opacity-50 disabled:cursor-not-allowed hover:bg-gray-50"
              style={{ color: '#1a1a2e', borderColor: 'rgba(0,0,0,0.15)' }}
            >
              <RotateCcw className="w-4 h-4" />
              Revert to separate Problem slide
            </button>
          </div>

          <button
            type="button"
            onClick={() => navigate('/')}
            className="w-full mt-4 px-5 py-3 rounded-2xl text-sm font-medium text-gray-600 hover:text-gray-900 hover:bg-gray-50 transition-colors"
          >
            Preview landing page
          </button>

          <p className="text-xs text-gray-400 mt-6 leading-relaxed">
            Your choice is saved in this browser via localStorage. Other visitors always see the merged layout unless they use this page.
          </p>
        </div>
      </div>
    </div>
  );
}
