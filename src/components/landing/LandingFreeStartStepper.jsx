import { Link } from 'react-router-dom';
import { Link2, Upload, Users, MapPin, Compass } from 'lucide-react';
import { useI18n } from '@/lib/i18n';
import { lovedByUsersLabel, useVisitorCount } from '@/hooks/useVisitorCount';
import SocialProofAvatars from '@/components/landing/SocialProofAvatars';
import { DEMO_MOCKUP_LISTING_URL } from '@/lib/listingMockMeta';

const PINK = '#ff0a54';
const PINK_DEEP = '#f1134e';
const PINK_LIGHT = '#ffc0cb';

/** After login, resume Create Workspace on the landing hero. */
export const PENDING_CREATE_WORKSPACE_KEY = 'pendingCreateWorkspace';
export const PENDING_FREE_START_URL_KEY = 'pendingFreeStartUrl';

/**
 * Landing hero left column. Parent owns UploadPropertyModal so spatial phase
 * can reuse this slot + the Cesium map panel beside it.
 * Guests can create without login (claim session minted by parent openUpload).
 */
export default function LandingFreeStartStepper({ listingUrl = '', onListingUrlChange, onCreateWorkspace, heroTitle1, heroTitle2, heroSubtitle }) {
  const { t } = useI18n();
  const visitorCount = useVisitorCount();

  function handleCreateEmpty() {
    onCreateWorkspace?.(listingUrl.trim() || DEMO_MOCKUP_LISTING_URL);
  }

  // Auto-advance to the next step the moment a listing URL is pasted — no button press needed.
  function handlePaste(e) {
    const pasted = (e.clipboardData?.getData('text') || '').trim();
    if (!pasted) return;
    const looksLikeUrl = /^https?:\/\//i.test(pasted) || /\.[a-z]{2,}(\/|$)/i.test(pasted);
    if (!looksLikeUrl) return;
    e.preventDefault();
    const normalized = /^https?:\/\//i.test(pasted) ? pasted : `https://${pasted}`;
    onListingUrlChange?.(normalized);
    onCreateWorkspace?.(normalized);
  }

  return (
    <div className="relative h-full flex flex-col items-start text-left w-full">
      {/* Headline */}
      <div className="mb-2">
        <span
          className="relative inline-flex items-center rounded-full text-[11px] font-bold uppercase tracking-[0.18em] text-white overflow-hidden py-1"
          style={{
            background: 'linear-gradient(90deg, #4e54f8 0%, #ff4a8f 100%)',
            boxShadow: '0 6px 20px -6px rgba(120, 80, 220, 0.6)'
          }}>
          
          <span
            aria-hidden
            className="pointer-events-none absolute inset-x-0 top-0 h-1/2"
            style={{ background: 'linear-gradient(180deg, rgba(255,255,255,0.35), transparent)' }} />
          
          100% Free to Start
        </span>
        <h1
          className="mt-3 text-[28px] md:text-[2.5rem] font-extrabold leading-[1.05] tracking-tight no-underline capitalize text-left"
          style={{ color: '#FFFFFF', fontFamily: "'Inter', sans-serif" }}>
          
          {heroTitle1 || t('hero.title1')}{' '}
          <span style={{ color: '#ff3366' }}>{heroTitle2 || t('hero.title2')}</span>
        </h1>
        <p
          className="mt-3 text-sm md:text-base max-w-md"
          style={{ color: 'rgba(255,255,255,0.72)' }}>
          
          {heroSubtitle || t('stepper.subtitleNew')}
        </p>
      </div>

      {/* Input */}
      <div className="relative mt-5 w-full">
        <style>{`
          @keyframes hapstr-bar-pulse {
            0%, 100% { box-shadow: 0 0 0 1px rgba(255,138,76,0.55), 0 0 22px -2px rgba(255,74,143,0.65), 0 18px 40px -12px rgba(255,74,143,0.55); }
            50% { box-shadow: 0 0 0 1px rgba(255,138,76,0.8), 0 0 34px 2px rgba(255,74,143,0.9), 0 22px 50px -10px rgba(255,74,143,0.7); }
          }
          @keyframes hapstr-shimmer {
            0% { transform: translateX(-120%); }
            60%, 100% { transform: translateX(220%); }
          }
          @keyframes hapstr-caret {
            0%, 100% { opacity: 0.2; transform: translateY(0) scale(1); }
            50% { opacity: 1; transform: translateY(-2px) scale(1.15); }
          }
        `}</style>
        <div
          className="relative rounded-xl p-[1.5px]"
          style={{
            background: 'linear-gradient(110deg, #ffb23e 0%, #ff5a5f 35%, #ff0a54 70%, #8a5cf6 100%)',
            animation: 'hapstr-bar-pulse 2.4s ease-in-out infinite'
          }}>
          
          <div className="relative overflow-hidden rounded-[10px]">
            <input
              value={listingUrl}
              onChange={(e) => onListingUrlChange?.(e.target.value)}
              onPaste={handlePaste}
              placeholder="Paste your existing listing to create a workspace for your buyers"
              className="relative w-full pl-11 pr-4 py-4 text-sm font-medium focus:outline-none placeholder:text-white/45"
              style={{ background: 'rgba(12,8,24,0.86)', backdropFilter: 'blur(6px)', color: '#FFFFFF' }} />
            
            {/* shimmer sweep */}
            <span
              aria-hidden
              className="pointer-events-none absolute inset-y-0 left-0 w-1/3"
              style={{
                background: 'linear-gradient(90deg, transparent, rgba(255,255,255,0.18), transparent)',
                animation: 'hapstr-shimmer 3.2s ease-in-out infinite'
              }} />
            
            {/* glowing link icon medallion */}
            <span
              className="pointer-events-none absolute left-2 top-1/2 -translate-y-1/2 flex items-center justify-center rounded-full"
              style={{
                width: 30,
                height: 30,
                background: 'linear-gradient(135deg, #ff8a3c 0%, #ff0a54 100%)',
                boxShadow: '0 0 14px rgba(255,74,143,0.85)'
              }}>
              
              <Link2 className="w-4 h-4 text-white" strokeWidth={2.5} />
            </span>
          </div>
        </div>
        










        
      </div>

      {/* Buttons */}
      <div className="mt-3 w-full">
        <button
          type="button"
          onClick={handleCreateEmpty}
          className="inline-flex w-full items-center justify-center gap-2 text-sm font-bold transition-colors hover:bg-pink-500/10 rounded pt-3 pr-4 pb-3 pl-4"
          style={{ border: `1px solid ${PINK}`, color: PINK, background: 'transparent' }}>
          
          {t('stepper.createDemo')}
        </button>
      </div>

      {/* Floor plan upload link */}
      






      

      {/* Social proof */}
      <div className="mt-5">
        <Link to="/buyer-open-house" className="inline-flex">
          <SocialProofAvatars label={lovedByUsersLabel(visitorCount)} />
        </Link>
      </div>

      {/* Feature tabs */}
      <div className="mt-4 w-full">
        <img
          src="https://media.base44.com/images/public/6a1d108cdafa3260a424898e/97f444547_Gemini_Generated_Image_z1cehrz1cehrz1ce.png"
          alt="Buyers share with family · Pin & discuss · Realtors stay in the loop"
          loading="lazy"
          className="w-full rounded-xl" />
        
      </div>

    </div>);

}