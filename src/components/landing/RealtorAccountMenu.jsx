import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { User, LayoutDashboard, LogIn } from 'lucide-react';
import { useI18n } from '@/lib/i18n';
import { recordInteraction } from '@/lib/trafficTracking';
import { REALTOR_LOGIN_HREF } from '@/lib/realtorUploadNav';

/**
 * Account icon shown on the realtor landing nav when the visitor is not signed in.
 * Clicking it reveals two options: Sign in, or Dashboard (which routes through
 * sign-in when there is no session yet).
 */
export default function RealtorAccountMenu({ loginHref }) {
  const { t } = useI18n();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const ref = useRef(null);

  useEffect(() => {
    const handleClick = (e) => {
      if (ref.current && !ref.current.contains(e.target)) setOpen(false);
    };
    document.addEventListener('mousedown', handleClick);
    return () => document.removeEventListener('mousedown', handleClick);
  }, []);

  const goSignIn = () => {
    setOpen(false);
    recordInteraction('Sign in');
    navigate(loginHref);
  };

  const goDashboard = () => {
    setOpen(false);
    recordInteraction('Dashboard');
    // Not signed in yet — go to sign-in, then onward to the realtor dashboard.
    navigate(REALTOR_LOGIN_HREF);
  };

  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="flex items-center justify-center w-9 h-9 rounded-full border border-black/15 hover:bg-black/5 transition-all"
        style={{ color: '#4a4a6a' }}
        aria-label={t('nav.signIn')}
      >
        <User className="w-4 h-4 shrink-0" />
      </button>

      {open && (
        <div className="absolute right-0 top-full mt-2 w-44 bg-white border border-black/10 rounded-xl shadow-2xl z-50 overflow-hidden">
          <button
            type="button"
            onClick={goSignIn}
            className="w-full flex items-center gap-2 px-4 py-2.5 text-sm text-[#1a1a2e] hover:bg-black/5 transition-colors"
          >
            <LogIn className="w-4 h-4" />
            {t('nav.signIn')}
          </button>
          <button
            type="button"
            onClick={goDashboard}
            className="w-full flex items-center gap-2 px-4 py-2.5 text-sm text-[#1a1a2e] hover:bg-black/5 transition-colors border-t border-black/5"
          >
            <LayoutDashboard className="w-4 h-4" />
            {t('nav.dashboard')}
          </button>
        </div>
      )}
    </div>
  );
}