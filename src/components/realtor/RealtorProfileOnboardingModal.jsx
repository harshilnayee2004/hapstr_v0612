import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Sparkles, X } from 'lucide-react';
import RealtorProfileMediaForm from '@/components/realtor/RealtorProfileMediaForm';
import { dismissProfileOnboarding } from '@/lib/realtorProfile';
import { useCurrentUser } from '@/hooks/useCurrentUser';
import { useAuth } from '@/lib/AuthContext';

/**
 * Shown after a realtor publishes their first listing — prompt to add
 * profile photo, business card, and company logo.
 */
export default function RealtorProfileOnboardingModal({ onClose }) {
  const user = useCurrentUser();
  const { checkUserAuth } = useAuth();
  const [savingDone, setSavingDone] = useState(false);

  const handleClose = () => {
    dismissProfileOnboarding();
    onClose?.();
  };

  const handleSaved = async () => {
    setSavingDone(true);
    try {
      await checkUserAuth?.();
    } catch {
      // ignore
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 p-0 sm:p-4">
      <div className="w-full sm:max-w-2xl rounded-t-2xl sm:rounded-2xl border border-border/60 bg-card shadow-2xl overflow-hidden">
        <div className="flex items-start justify-between gap-3 px-5 pt-5 pb-3 border-b border-border/40">
          <div className="min-w-0">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-primary flex items-center gap-1.5 mb-1">
              <Sparkles className="w-3.5 h-3.5" />
              Listing published
            </p>
            <h2 className="font-display text-lg font-bold text-foreground">
              Complete your realtor profile
            </h2>
            <p className="text-sm text-muted-foreground mt-1 leading-relaxed">
              Add your photo, business card, and company logo so buyers recognize you on every listing.
            </p>
          </div>
          <button
            type="button"
            onClick={handleClose}
            className="p-1.5 rounded-lg text-muted-foreground hover:text-foreground hover:bg-secondary shrink-0"
            aria-label="Close"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="px-5 py-5">
          <RealtorProfileMediaForm user={user} onSaved={handleSaved} compact />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-4 border-t border-border/40 bg-secondary/20">
          <Link
            to="/app/settings"
            onClick={handleClose}
            className="text-sm text-primary hover:underline font-medium"
          >
            Open full Profile
          </Link>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleClose}
              className="px-4 py-2 rounded-lg text-sm font-medium text-muted-foreground hover:text-foreground hover:bg-secondary"
            >
              Skip for now
            </button>
            <button
              type="button"
              onClick={handleClose}
              className="px-4 py-2 rounded-lg bg-primary text-white text-sm font-semibold hover:bg-primary/90"
            >
              {savingDone ? 'Done' : 'Continue'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
