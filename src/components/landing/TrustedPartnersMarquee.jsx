import HapstrLogo from '@/components/brand/HapstrLogo';
import { TRUSTED_PARTNER_LOGOS } from '@/data/trustedPartnerLogos';
import PartnerLogoMark from './PartnerLogoMark';

export default function TrustedPartnersMarquee() {
  const track = [...TRUSTED_PARTNER_LOGOS, ...TRUSTED_PARTNER_LOGOS];

  return (
    <div className="relative overflow-hidden py-2" aria-label="Partner brands">
      <div className="pointer-events-none absolute inset-y-0 left-0 z-10 w-16 bg-gradient-to-r from-[#F6F1EA] to-transparent" />
      <div className="pointer-events-none absolute inset-y-0 right-0 z-10 w-16 bg-gradient-to-l from-[#F6F1EA] to-transparent" />

      <div className="flex w-max animate-[marquee_42s_linear_infinite] items-center gap-10 px-6">
        <div className="flex shrink-0 items-center gap-2.5 rounded-xl border border-[#E4DCD2] bg-white px-4 py-2">
          <HapstrLogo height={22} variant="ink" />
          <span className="text-sm font-bold tracking-tight text-[#1A1A2E]">HapSTR</span>
        </div>
        {track.map((partner, index) => (
          <PartnerLogoMark
            key={`${partner.id}-${index}`}
            partner={partner}
            className="opacity-80"
          />
        ))}
      </div>

      <style>{`
        @keyframes marquee {
          from { transform: translateX(0); }
          to { transform: translateX(-50%); }
        }
      `}</style>
    </div>
  );
}
