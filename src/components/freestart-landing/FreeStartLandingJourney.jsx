import { useState } from 'react';
import { HOME_BUYING_STAGES } from '@/components/freestart-landing/homeBuyingStages';
import HomeBuyingStagePanel from '@/components/freestart-landing/HomeBuyingStagePanel';

export default function FreeStartLandingJourney() {
  const [activeStage, setActiveStage] = useState(0);
  const selectStage = (index) =>
    setActiveStage(Math.max(0, Math.min(HOME_BUYING_STAGES.length - 1, index)));

  const handleKeyDown = (event) => {
    const keys = {
      ArrowRight: (activeStage + 1) % 4,
      ArrowLeft: (activeStage + 3) % 4,
      Home: 0,
      End: 3,
    };
    if (!(event.key in keys)) return;
    event.preventDefault();
    selectStage(keys[event.key]);
    document.getElementById(`buying-tab-${keys[event.key]}`)?.focus();
  };

  return (
    <section
      id="how-it-works"
      className="home-editorial scroll-mt-20 border-t border-[#E4DCD2] bg-[#F6F1EA] text-[#1A1A2E]"
    >
      <div id="journey" className="mx-auto max-w-6xl px-5 py-16 sm:px-6 md:py-20">
        <div className="max-w-2xl">
          <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#8A847C]">
            Every stage of buying a home
          </p>
          <h2 className="mt-3 text-3xl font-extrabold tracking-tight sm:text-4xl md:text-5xl">
            From browsing to your offer.
          </h2>
          <p className="mt-4 text-base leading-relaxed text-[#5C574F]">
            One home folder connects the reports, visits, repair estimates, and decisions along the way. Select a stage to explore.
          </p>
        </div>

        <div
          role="tablist"
          aria-label="Stages of home buying"
          onKeyDown={handleKeyDown}
          className="mt-10 grid grid-cols-2 gap-2 sm:grid-cols-4"
        >
          {HOME_BUYING_STAGES.map((stage, index) => {
            const active = activeStage === index;
            return (
              <button
                key={stage.name}
                id={`buying-tab-${index}`}
                type="button"
                role="tab"
                aria-selected={active}
                aria-controls={`buying-panel-${index}`}
                tabIndex={active ? 0 : -1}
                onClick={() => selectStage(index)}
                className={`flex items-center justify-center gap-2 rounded-xl border px-3 py-3 text-sm font-semibold transition-colors ${
                  active
                    ? 'border-[#1A1A2E] bg-[#1A1A2E] text-[#F6F1EA]'
                    : 'border-[#E4DCD2] bg-white text-[#1A1A2E] hover:border-[#1A1A2E]/30'
                }`}
              >
                <span className={active ? 'text-[#C8C2B8]' : 'text-[#8A847C]'}>{index + 1}.</span>
                {stage.name}
              </button>
            );
          })}
        </div>

        <HomeBuyingStagePanel
          stage={HOME_BUYING_STAGES[activeStage]}
          index={activeStage}
          total={HOME_BUYING_STAGES.length}
          onSelect={selectStage}
        />
      </div>
    </section>
  );
}
