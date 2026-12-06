const PINK = '#ff0055';
const NAVY = '#0b0b2e';

const BROKERAGES = [
  'exp Realty',
  'Compass',
  'Keller Williams',
  'RE/MAX',
  'Berkshire Hathaway',
  'Coldwell Banker',
];

export default function FreeStartFinalCta({ onStart }) {
  return (
    <section className="px-6 pb-24">
      <div className="max-w-6xl mx-auto">
        <div
          className="flex flex-wrap items-center justify-center gap-x-10 gap-y-4 mb-12 text-center"
          style={{ color: '#9ca3af' }}
        >
          {BROKERAGES.map((b) => (
            <span key={b} className="text-lg font-semibold tracking-tight">
              {b}
            </span>
          ))}
        </div>

        <div
          className="rounded-[2rem] px-8 md:px-16 py-14 md:py-20 text-center"
          style={{ background: NAVY }}
        >
          <h2
            className="text-3xl md:text-4xl font-light text-white max-w-2xl mx-auto"
            style={{ fontFamily: "'Lora', serif" }}
          >
            Ready to stop guessing and start closing?
          </h2>
          <p className="mt-4 text-white/60 max-w-xl mx-auto">
            Create your own workspace and see the power of Hapstr.
          </p>
          <div className="mt-8 flex flex-col sm:flex-row items-center justify-center gap-3">
            <button
              type="button"
              className="px-6 py-3 rounded-full text-sm font-bold border border-white/30 text-white hover:bg-white/10 transition-colors"
            >
              View Pricing
            </button>
            <button
              type="button"
              onClick={onStart}
              className="px-6 py-3 rounded-full text-sm font-bold bg-white text-black hover:bg-white/90 transition-colors"
            >
              Start My Workspace
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}