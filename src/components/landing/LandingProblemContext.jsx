import { EyeOff, MessageSquare } from 'lucide-react';
import { useI18n } from '@/lib/i18n';

const SCATTERED_CHANNELS = ['iMessage', 'WhatsApp', 'Maps', 'Email'];

export default function LandingProblemContext({ embedded = false }) {
  const { t } = useI18n();
  const content = (
    <div className={`flex flex-col lg:flex-row lg:items-center gap-4 ${embedded ? 'px-5 sm:px-6 py-5' : ''}`}>
      <div className="flex items-start gap-3 min-w-0 flex-1">
        <div className="w-10 h-10 rounded-xl bg-gray-100 flex items-center justify-center shrink-0">
          <EyeOff className="w-5 h-5 text-gray-400" />
        </div>
        <div className="min-w-0">
          <p className="text-[10px] font-bold uppercase tracking-widest mb-1" style={{ color: '#1A1A2E' }}>
            {t('ctx.eyebrow')}
          </p>
          <p className="text-sm font-semibold text-gray-800 leading-snug">
            {t('ctx.title')}
          </p>
          <p className="text-xs text-gray-500 mt-1 leading-relaxed">
            {t('ctx.sub')}
          </p>
        </div>
      </div>

      <div className="flex flex-wrap gap-2 lg:justify-end shrink-0">
        {SCATTERED_CHANNELS.map((ch) => (
          <span
            key={ch}
            className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-[#F5F0E8] rounded-full text-[11px] font-medium text-gray-600 border border-black/5"
          >
            <MessageSquare className="w-3 h-3" style={{ color: '#6b3fa0' }} />
            {ch}
          </span>
        ))}
      </div>
    </div>
  );

  if (embedded) return content;

  return (
    <div className="rounded-2xl border border-black/5 bg-white/80 backdrop-blur-sm px-4 sm:px-5 py-4 shadow-sm">
      {content}
    </div>
  );
}