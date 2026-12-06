import { useState } from 'react';
import { Link } from 'react-router-dom';
import { track } from '@/lib/analytics';
import { ArrowLeft } from 'lucide-react';
import HapstrLogo from '@/components/brand/HapstrLogo';
import FloorPlanUploadStep from '@/components/floorplan/FloorPlanUploadStep';
import CategoryPhotosStep from '@/components/floorplan/CategoryPhotosStep';
import StitchPreviewStep from '@/components/floorplan/StitchPreviewStep';

export default function FloorPlanWizard() {
  const [step, setStep] = useState(1);
  const [floorPlan, setFloorPlan] = useState(null);
  const [photos, setPhotos] = useState({});

  return (
    <div className="min-h-screen bg-white" style={{ fontFamily: "'Inter', sans-serif" }}>
      <header className="sticky top-0 z-40 bg-white/90 backdrop-blur border-b border-gray-100">
        <div className="max-w-6xl mx-auto px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Link to="/buyer-open-house" className="inline-flex items-center gap-1.5 text-sm font-semibold text-gray-500 hover:text-gray-700">
              <ArrowLeft className="w-4 h-4" /> Free Start
            </Link>
          </div>
          <Link to="/buyer-open-house" className="flex items-center">
                <HapstrLogo height={28} variant="ink" />
          </Link>
          <div className="w-24" aria-hidden />
        </div>
      </header>

      {/* progress bar */}
      <div className="max-w-3xl mx-auto px-6 pt-6">
        <div className="flex items-center gap-2">
          {[1, 2, 3].map((n) => (
            <div
              key={n}
              className="flex-1 h-1.5 rounded-full transition-colors"
              style={{ background: n <= step ? '#ff0055' : '#e5e7eb' }}
            />
          ))}
        </div>
        <p className="mt-2 text-xs text-gray-400 text-center">Step {step} of 3</p>
      </div>

      <main className="max-w-6xl mx-auto px-6 py-10 md:py-14">
        {step === 1 && (
          <FloorPlanUploadStep
            floorPlan={floorPlan}
            setFloorPlan={setFloorPlan}
            onNext={() => { track('floor_plan_wizard_step_advanced', { from_step: 1, to_step: 2 }); setStep(2); }}
          />
        )}
        {step === 2 && (
          <CategoryPhotosStep
            photos={photos}
            setPhotos={setPhotos}
            floorPlan={floorPlan}
            onNext={() => { track('floor_plan_wizard_step_advanced', { from_step: 2, to_step: 3 }); setStep(3); }}
            onBack={() => setStep(1)}
          />
        )}
        {step === 3 && (
          <StitchPreviewStep
            floorPlan={floorPlan}
            photos={photos}
            onBack={() => setStep(2)}
          />
        )}
      </main>
    </div>
  );
}