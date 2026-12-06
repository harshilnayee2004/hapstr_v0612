const METRICS = [
  { value: '2.3x', label: 'More Likely to Close', description: 'Realtors using Hapstr guide decisions, not guess.' },
  { value: '8+ hrs', label: 'Saved per Deal', description: 'Save hours of follow-ups and reconstruction.' },
  { value: '85%', label: 'Buyers Engaged', description: 'Buyers invited to a workspace stay in the loop.' },
];

const ACCENT = '#1A1A2E';

/**
 * Metrics block styled to match the Decision Journey section — light purple
 * background, Lora serif numerals, dark ink labels.
 */
export default function DecisionJourneyMetrics() {
  return (
    <section className="bg-[#F7F5FC] pb-16 md:pb-20 px-6">
      <div className="max-w-5xl mx-auto">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 sm:gap-10">
          {METRICS.map((m) => (
            <div key={m.label} className="flex flex-col items-center text-center">
              <div
                className="text-4xl md:text-5xl font-bold leading-none"
                style={{ color: ACCENT, fontFamily: "'Lora', serif" }}
              >
                {m.value}
              </div>
              <div
                className="mt-3 text-sm md:text-base font-bold leading-tight"
                style={{ color: '#1a1a2e' }}
              >
                {m.label}
              </div>
              <p className="mt-1.5 text-xs md:text-sm leading-relaxed text-gray-500 max-w-[16rem]">
                {m.description}
              </p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}