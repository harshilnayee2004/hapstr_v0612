import { Sparkles } from 'lucide-react';
import { LANDING_COLORS } from '@/components/landing/landingTheme';

/**
 * Small "No signup" pill badge shown inside CTA buttons.
 * Consistent styling across all landing-page CTAs.
 */
export default function NoSignupTag() {
  return (
    <span
      className="inline-flex items-center gap-0.5 rounded-full bg-white/95 px-1.5 py-0.5 text-[10px] font-extrabold leading-none tracking-wide shrink-0 hidden"
      style={{ color: LANDING_COLORS.pink }}>
      
      <Sparkles className="w-2.5 h-2.5" />
      No signup
    </span>);

}