import HapstrLogo from '@/components/brand/HapstrLogo';
import TrustedPartnersMarquee from '@/components/landing/TrustedPartnersMarquee';

export default function FreeStartLandingTrust() {
  return (
    <section id="about" className="border-t border-[#E4DCD2] bg-[#F6F1EA] text-[#1A1A2E]">
      <div className="mx-auto max-w-6xl px-5 py-14 text-center sm:px-6 md:py-16">
        <div className="mx-auto mb-6 flex justify-center">
          <HapstrLogo height={28} variant="ink" />
        </div>
        <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#8A847C]">
          Trusted around the open house
        </p>
        <div className="mt-6 -mx-5 sm:-mx-6">
          <TrustedPartnersMarquee />
        </div>
      </div>
    </section>
  );
}
