import { BadgeCheck } from 'lucide-react';

const ACCENT = '#f39775';

export default function RealtorInLoopBanner() {
  return (
    <div
      className="w-full rounded-2xl px-5 py-4 sm:px-6 sm:py-5 flex items-center gap-4"
      style={{
        background: 'rgba(35, 36, 46, 0.92)',
        border: '1px solid #3e404e',
        backdropFilter: 'blur(6px)'
      }}>
      <div
        className="shrink-0 flex items-center justify-center rounded-full"
        style={{
          width: 44,
          height: 44,
          background: ACCENT,
          boxShadow: `0 0 16px ${ACCENT}55`
        }}>
        <BadgeCheck className="w-6 h-6 text-white" strokeWidth={2.5} />
      </div>
      <div className="min-w-0 flex flex-col gap-1">
        <span
          className="text-[12px] font-semibold uppercase tracking-[0.14em]"
          style={{ color: ACCENT }}>
          Your Realtor, In the Loop
        </span>
        <p className="text-[15px] sm:text-[16px] leading-snug text-white/85">Stay with buyers after they leave — answer questions, add context to your 3D tour, and guide them from "we'll think about it" to offer

        </p>
      </div>
    </div>);

}