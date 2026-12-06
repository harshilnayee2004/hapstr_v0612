import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, ArrowRight, Camera, FileSignature, FolderOpen, Pin } from 'lucide-react';
import { trackOpenHouseCtaClick } from '@/lib/openHouseCtaTracking';

const STAGE_ICONS = {
  Browse: FolderOpen,
  Visit: Camera,
  Compare: Pin,
  Offers: FileSignature,
};

/**
 * Illustration always sits underneath, so the frame is never empty.
 * The photo fades in on top only once it has loaded (and is hidden if it fails).
 */
function StagePicture({ src, alt, stageName }) {
  const [loaded, setLoaded] = useState(false);
  const [failed, setFailed] = useState(false);
  const Icon = STAGE_ICONS[stageName] || FolderOpen;

  return (
    <div className="relative aspect-[4/3] overflow-hidden rounded-xl bg-[#F6F1EA]">
      <div className="absolute inset-0 flex flex-col items-center justify-center gap-5 p-8 text-center">
        <span className="flex h-20 w-20 items-center justify-center rounded-2xl bg-white text-[#1A1A2E] shadow-sm ring-1 ring-[#E4DCD2]">
          <Icon className="h-9 w-9" strokeWidth={1.6} aria-hidden />
        </span>
        <p className="max-w-xs text-sm font-semibold leading-snug text-[#1A1A2E]">{alt}</p>
      </div>
      {!failed ? (
        <img
          src={src}
          alt=""
          loading="lazy"
          referrerPolicy="no-referrer"
          onLoad={() => setLoaded(true)}
          onError={() => setFailed(true)}
          className={`absolute inset-0 h-full w-full object-contain object-top transition-opacity duration-300 ${
            loaded ? 'opacity-100' : 'opacity-0'
          }`}
        />
      ) : null}
    </div>
  );
}

export default function HomeBuyingStagePanel({ stage, index, total, onSelect }) {
  return (
    <div
      role="tabpanel"
      id={`buying-panel-${index}`}
      aria-labelledby={`buying-tab-${index}`}
      className="mt-8 grid items-center gap-8 md:grid-cols-2 md:gap-12"
    >
      <div className="overflow-hidden rounded-2xl border border-[#E4DCD2] bg-white p-4 sm:p-6">
        <StagePicture key={stage.image} src={stage.image} alt={stage.alt} stageName={stage.name} />
      </div>

      <div>
        <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#8A847C]">
          Stage {index + 1} of {total} · {stage.name}
        </p>
        <h3 className="mt-3 text-3xl font-extrabold tracking-tight md:text-4xl">{stage.title}</h3>
        <p className="mt-4 text-base leading-relaxed text-[#5C574F]">{stage.copy}</p>
        <Link
          to={stage.to}
          onClick={index < 2 ? () => trackOpenHouseCtaClick('journey') : undefined}
          className="mt-6 inline-flex items-center gap-2 text-sm font-semibold text-[#1A1A2E] underline underline-offset-4"
        >
          {stage.label}
          <ArrowRight className="h-4 w-4" />
        </Link>
        <div className="mt-8 flex items-center gap-3">
          <button
            type="button"
            onClick={() => onSelect(index - 1)}
            disabled={index === 0}
            className="inline-flex items-center gap-2 rounded-xl border border-[#E4DCD2] bg-white px-4 py-3 text-sm font-semibold disabled:opacity-40"
          >
            <ArrowLeft className="h-4 w-4" />
            Previous
          </button>
          <button
            type="button"
            onClick={() => onSelect(index + 1)}
            disabled={index === total - 1}
            className="inline-flex items-center gap-2 rounded-xl border border-[#E4DCD2] bg-white px-4 py-3 text-sm font-semibold disabled:opacity-40"
          >
            Next
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
