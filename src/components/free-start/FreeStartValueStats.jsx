const PINK = '#ff0055';
const INK = '#14143b';

const STATS = [
  { value: '2.3x', label: 'More Likely to Close', desc: 'Realtors using Hapstr guide decisions, not guess.' },
  { value: '8+ hrs', label: 'Saved per Deal', desc: 'Save hours of follow-ups and reconstruction.' },
  { value: '85%', label: 'Buyers Engaged', desc: 'Buyers invited to a workspace stay in the loop.' },
];

export default function FreeStartValueStats() {
  return (
    <section className="px-6 py-20 bg-white">
      <div className="max-w-4xl mx-auto text-center">
        <h2
          className="text-3xl md:text-4xl font-light"
          style={{ fontFamily: "'Lora', serif", color: INK }}
        >
          Realtors close more deals with Hapstr
        </h2>
        <p className="mt-4 text-lg" style={{ color: '#6b7280' }}>
          Hapstr keeps you in the loop of your buyers&rsquo; decision journey—so you can guide, not guess.
        </p>
        <a href="#" className="mt-5 inline-flex items-center gap-1 font-semibold" style={{ color: PINK }}>
          See how it works →
        </a>
      </div>
      <div className="max-w-5xl mx-auto mt-12 grid md:grid-cols-3 gap-8">
        {STATS.map((s) => (
          <div key={s.value} className="text-center">
            <div
              className="text-4xl md:text-5xl font-bold"
              style={{ fontFamily: "'Lora', serif", color: PINK }}
            >
              {s.value}
            </div>
            <p className="mt-2 font-bold text-sm" style={{ color: INK }}>
              {s.label}
            </p>
            <p className="mt-1 text-sm" style={{ color: '#9ca3af' }}>
              {s.desc}
            </p>
          </div>
        ))}
      </div>
    </section>
  );
}