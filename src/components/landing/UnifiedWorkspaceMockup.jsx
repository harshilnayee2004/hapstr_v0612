import { MapPin, Footprints } from 'lucide-react';
import { useI18n } from '@/lib/i18n';

const WORKSPACE_MOCKUP_SRC = '/images/unified-workspace-mockup.png?v=5';

export default function UnifiedWorkspaceMockup() {
  const { t } = useI18n();
  return (
    <div className="w-full rounded-3xl overflow-hidden border border-black/8 shadow-2xl bg-white">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 px-4 sm:px-5 py-3.5 border-b border-black/5 bg-[#fafafa]">
        <div className="flex flex-wrap items-center gap-2">
          <span
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[11px] font-bold text-white"
            style={{ background: 'linear-gradient(135deg, #1A1A2E, #2A2A3C)' }}
          >
            <MapPin className="w-3 h-3" />
            {t('mock.badge.map')}
          </span>
          <span className="text-xs font-bold text-gray-300">+</span>
          <span
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[11px] font-bold border-2"
            style={{
              color: '#1A1A2E',
              borderColor: 'rgba(255,61,139,0.35)',
              background: 'rgba(255,61,139,0.06)',
            }}
          >
            <Footprints className="w-3 h-3" />
            {t('mock.badge.walk')}
          </span>
        </div>
        <p className="text-[11px] font-medium text-gray-400 sm:text-right">
          {t('mock.badge.caption')}
        </p>
      </div>

      <img
        src={WORKSPACE_MOCKUP_SRC}
        alt="Unified workspace — 3D neighborhood map with 3D walkthrough, pinned discussions, and live collaboration"
        className="w-full h-auto block"
        loading="lazy"
        decoding="async"
      />
    </div>
  );
}