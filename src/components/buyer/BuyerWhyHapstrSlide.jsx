import { MessageSquare, Camera, Mic, StickyNote, Brain, ArrowRight, Users } from 'lucide-react';

const SUNSET_GRADIENT = 'linear-gradient(135deg, #FF935B 0%, #FF6B6B 100%)';
const SUNSET_GRADIENT_SOFT = 'linear-gradient(135deg, #FFD7BD 0%, #FFD1DC 100%)';

const SCATTERED = [
  { icon: MessageSquare, label: 'iMessage', hint: '“loved the kitchen”' },
  { icon: Camera, label: 'Camera roll', hint: '247 photos, no labels' },
  { icon: Mic, label: 'Voice memos', hint: '“the one with the big yard”' },
  { icon: StickyNote, label: 'Notes app', hint: 'pros / cons, unsorted' },
  { icon: Brain, label: 'Your memory', hint: '“wait, which house was that?”' },
];

export default function BuyerWhyHapstrSlide() {
  return (
    <section id="why-hapstr" className="px-4 sm:px-6 py-16 sm:py-24" style={{ background: '#FFF7F0' }}>
      <div className="max-w-5xl mx-auto">
        {/* Heading */}
        <div className="text-center mb-12">
          <span
            className="inline-flex items-center rounded-full px-3 py-1 text-[11px] font-bold uppercase tracking-[0.18em] mb-5"
            style={{ background: SUNSET_GRADIENT_SOFT, color: '#B8451F' }}
          >
            Why Hapstr
          </span>
          <h2
            className="text-3xl sm:text-4xl lg:text-[2.75rem] font-extrabold leading-[1.1] tracking-tight"
            style={{ color: '#1A1A1A', fontFamily: "'Inter', sans-serif" }}
          >
            You both walked the same homes. <br className="hidden sm:block" />
            <span style={{ color: '#FF6B6B' }}>So why are you arguing about them?</span>
          </h2>
          <p className="mt-5 text-sm sm:text-base max-w-2xl mx-auto leading-relaxed" style={{ color: '#7A6A5A' }}>
            You get home from a full day of open houses, sit down to compare — and realize you and
            your partner are looking at completely different pictures. You remember the sunny
            kitchen. They remember the cracked driveway. Neither of you can find the right photo,
            and the notes live in five different apps.
          </p>
        </div>

        {/* The misalignment moment */}
        <div
          className="rounded-3xl p-6 sm:p-8 mb-5 relative overflow-hidden"
          style={{ background: '#FFFFFF', border: '1px solid #F8E8D9' }}
        >
          <div className="flex items-center gap-2 mb-5">
            <span
              className="w-8 h-8 rounded-xl flex items-center justify-center"
              style={{ background: '#FFE0E0' }}
            >
              <Users className="w-4 h-4" style={{ color: '#E23E2E' }} />
            </span>
            <h3 className="font-display text-lg font-extrabold" style={{ color: '#1A1A1A' }}>
              The kitchen-table conversation that goes nowhere
            </h3>
          </div>

          <div className="grid sm:grid-cols-2 gap-4">
            {/* You */}
            <div className="rounded-2xl p-4" style={{ background: '#FFF9F2', border: '1px solid #F8E8D9' }}>
              <p className="text-xs font-bold uppercase tracking-wider mb-2" style={{ color: '#B8741F' }}>You</p>
              <p className="text-sm leading-relaxed" style={{ color: '#3A2A1A' }}>
                “The third one — the kitchen had that big window. Did you see the counter space?”
              </p>
            </div>
            {/* Partner */}
            <div className="rounded-2xl p-4" style={{ background: '#FFF9F2', border: '1px solid #F8E8D9' }}>
              <p className="text-xs font-bold uppercase tracking-wider mb-2" style={{ color: '#B8741F' }}>Your partner</p>
              <p className="text-sm leading-relaxed" style={{ color: '#3A2A1A' }}>
                “Which one was the third? The one with the weird bathroom? I didn't take a photo of the kitchen.”
              </p>
            </div>
          </div>

          <div className="mt-4 flex flex-wrap gap-2">
            {SCATTERED.map(({ icon: Icon, label }) => (
              <span
                key={label}
                className="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold"
                style={{ background: '#FFF1E6', color: '#8A6A4A', border: '1px solid #F8E8D9' }}
              >
                <Icon className="w-3.5 h-3.5" style={{ color: '#B8741F' }} />
                {label}
              </span>
            ))}
          </div>
          <p className="mt-5 text-xs font-semibold" style={{ color: '#E23E2E' }}>
            Different memories, different notes, different photos → no shared picture → no decision.
          </p>
        </div>

        {/* Solution */}
        <div
          className="rounded-3xl p-6 sm:p-7 relative overflow-hidden text-white"
          style={{ background: SUNSET_GRADIENT }}
        >
          <div className="flex items-center gap-2 mb-5">
            <span
              className="w-8 h-8 rounded-xl flex items-center justify-center"
              style={{ background: 'rgba(255,255,255,0.25)' }}
            >
              <ArrowRight className="w-4 h-4" />
            </span>
            <h3 className="font-display text-lg font-extrabold">With Hapstr, you sit down already aligned</h3>
          </div>
          <ul className="space-y-3 text-sm font-medium">
            <li className="flex items-start gap-2.5">
              <span className="mt-1.5 w-1.5 h-1.5 rounded-full bg-white shrink-0" />
              Both of you pinned the same moments, in context, while walking through.
            </li>
            <li className="flex items-start gap-2.5">
              <span className="mt-1.5 w-1.5 h-1.5 rounded-full bg-white shrink-0" />
              Open the shared workspace and see every home, every note, every photo — together.
            </li>
            <li className="flex items-start gap-2.5">
              <span className="mt-1.5 w-1.5 h-1.5 rounded-full bg-white shrink-0" />
              No more “which house was that?” — the answer is right there, with both your comments.
            </li>
            <li className="flex items-start gap-2.5">
              <span className="mt-1.5 w-1.5 h-1.5 rounded-full bg-white shrink-0" />
              The kitchen-table talk becomes a decision, not a detective hunt.
            </li>
          </ul>
          <p className="mt-6 text-xs font-bold uppercase tracking-wider" style={{ color: 'rgba(255,255,255,0.9)' }}>
            You walked it together. Now you decide it together.
          </p>
        </div>

        <p className="text-center text-sm italic mt-10 max-w-xl mx-auto" style={{ color: '#9A8A7A' }}>
          Stop retracing your steps. Start deciding together.
        </p>
      </div>
    </section>
  );
}