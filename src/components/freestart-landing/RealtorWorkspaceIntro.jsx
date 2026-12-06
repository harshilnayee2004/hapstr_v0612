import { ArrowLeft, ArrowRight, CreditCard, Link2, Box, QrCode } from 'lucide-react';
import { LANDING_COLORS } from '@/components/landing/landingTheme';
import HapstrLogo from '@/components/brand/HapstrLogo';

const INK = LANDING_COLORS.ink;
const PINK = LANDING_COLORS.pink;

const STEPS = [
{
  n: 1,
  icon: CreditCard,
  title: 'Upload your Business Card & Open House Flyers',
  body: 'Snap or upload the materials buyers will see at the door.'
},
{
  n: 2,
  icon: Link2,
  title: 'Paste your listing URL',
  body: 'We parse your data automatically — or you can enter details manually.'
},
{
  n: 3,
  icon: Box,
  title: 'Upload a Matterport or Zillow 3D file',
  body: 'If you have one, add it. If not, just skip this step.'
},
{
  n: 4,
  icon: QrCode,
  title: 'Create the workspace and download the QR code',
  body: 'Share the code so buyers can dump notes, pictures, and invite family.'
}];


/**
 * Intro screen shown before Quick open house setup when a realtor starts from
 * the buyer landing page.
 */
export default function RealtorWorkspaceIntro({ onUnderstand, onBack }) {
  return (
    <div className="min-h-[70vh] bg-gradient-to-b from-white via-slate-50 to-rose-50/40 hidden">
      <div className="max-w-2xl mx-auto px-6 py-10 md:py-16">
        <div className="flex items-center justify-between gap-3 mb-10">
          {onBack ?
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-500 hover:text-slate-900 transition-colors">
            
              <ArrowLeft className="w-4 h-4" />
              Back
            </button> :

          <span />
          }
          <HapstrLogo height={28} variant="ink" to="/buyer-open-house" />
        </div>

        <p
          className="text-[11px] uppercase tracking-[0.18em] font-bold"
          style={{ color: PINK }}>
          
          For realtors
        </p>
        <h1
          className="mt-3 text-3xl md:text-4xl font-bold leading-tight"
          style={{ fontFamily: "'Lora', serif", color: INK }}>
          
          Create a workspace
        </h1>
        <p className="mt-3 text-base md:text-lg text-slate-500 leading-relaxed max-w-xl">
          so your buyers can dump notes, pictures and invite their family to discuss.
        </p>

        <ol className="mt-10 space-y-4">
          {STEPS.map((step) =>
          <li
            key={step.n}
            className="flex gap-4 rounded-2xl border border-black/5 bg-white/90 p-4 shadow-sm">
            
              <div
              className="shrink-0 w-11 h-11 rounded-xl flex items-center justify-center text-white shadow-md"
              style={{ background: PINK }}
              aria-hidden>
              
                <step.icon className="w-5 h-5" />
              </div>
              <div className="min-w-0 pt-0.5">
                <div className="flex items-baseline gap-2">
                  <span className="text-xs font-bold tabular-nums" style={{ color: PINK }}>
                    {String(step.n).padStart(2, '0')}
                  </span>
                  <h2 className="text-sm md:text-base font-bold text-slate-900 leading-snug">
                    {step.title}
                  </h2>
                </div>
                <p className="mt-1 text-sm text-slate-500 leading-relaxed">{step.body}</p>
              </div>
            </li>
          )}
        </ol>

        <div className="mt-10 flex flex-col sm:flex-row gap-3">
          <button
            type="button"
            onClick={onUnderstand}
            className="inline-flex items-center justify-center gap-2 px-7 py-3.5 rounded-xl text-sm font-bold text-white shadow-lg hover:opacity-90 transition-opacity"
            style={{ background: PINK }}>
            
            Understand
            <ArrowRight className="w-4 h-4" />
          </button>
          {onBack ?
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center justify-center px-6 py-3.5 rounded-xl text-sm font-semibold text-slate-600 hover:bg-white/80 transition-colors">
            
              Not now
            </button> :
          null}
        </div>
      </div>
    </div>);

}