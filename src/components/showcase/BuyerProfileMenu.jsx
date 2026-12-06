import { useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { Link, useNavigate } from 'react-router-dom';
import { LogOut, User, ChevronDown, Building2, LayoutDashboard, Shield } from 'lucide-react';
import { savePortalPreference } from '@/lib/portalPreference';
import { useAuth } from '@/lib/AuthContext';
import { isPlatformAdmin } from '@/lib/adminAuth';

/**
 * @param {'up'|'down'|'side'} [placement]
 *   side — open beside the trigger (best for sidebar footers; never covers nav)
 */
export default function BuyerProfileMenu({
  variant = 'dark',
  dashboardHref,
  user: userProp,
  triggerClassName,
  avatarOnly = false,
  dropUp = false,
  placement,
  showPortalSwitch = false,
}) {
  const navigate = useNavigate();
  const { user: authUser, logout } = useAuth();
  const [user, setUser] = useState(userProp ?? authUser ?? null);
  const [open, setOpen] = useState(false);
  const [sidePos, setSidePos] = useState(null);
  const menuRef = useRef(null);
  const triggerRef = useRef(null);
  const panelRef = useRef(null);
  const isLight = variant === 'light';
  const useCompactTrigger = Boolean(triggerClassName) && !avatarOnly;
  const resolvedPlacement = placement || (dropUp ? 'up' : 'down');

  useEffect(() => {
    if (userProp) {
      setUser(userProp);
      return;
    }
    if (authUser) {
      setUser(authUser);
      return;
    }
    setUser(null);
  }, [userProp, authUser]);

  useEffect(() => {
    if (!open) return;
    const handleClick = (e) => {
      if (menuRef.current?.contains(e.target)) return;
      if (panelRef.current?.contains(e.target)) return;
      setOpen(false);
    };
    const handleKey = (e) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', handleClick);
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handleClick);
      document.removeEventListener('keydown', handleKey);
    };
  }, [open]);

  useEffect(() => {
    if (!open || resolvedPlacement !== 'side') {
      setSidePos(null);
      return;
    }
    const update = () => {
      const el = triggerRef.current;
      if (!el) return;
      const r = el.getBoundingClientRect();
      const panelW = 224;
      const gap = 10;
      const preferRight = r.right + gap + panelW < window.innerWidth - 8;
      setSidePos({
        top: Math.min(Math.max(8, r.bottom - 8), window.innerHeight - 8),
        left: preferRight ? r.right + gap : Math.max(8, r.left - gap - panelW),
        transform: 'translateY(-100%)',
      });
    };
    update();
    window.addEventListener('resize', update);
    window.addEventListener('scroll', update, true);
    return () => {
      window.removeEventListener('resize', update);
      window.removeEventListener('scroll', update, true);
    };
  }, [open, resolvedPlacement]);

  if (!user) return null;

  const initials = user.full_name
    ? user.full_name
        .split(' ')
        .map((n) => n[0])
        .slice(0, 2)
        .join('')
        .toUpperCase()
    : user.email?.[0]?.toUpperCase() || '?';

  const triggerLabel = useCompactTrigger ? 'Account' : user.full_name || user.email;
  const avatarSizeClass = avatarOnly
    ? 'w-9 h-9 text-sm'
    : useCompactTrigger
      ? 'w-4 h-4 text-[8px] leading-none'
      : 'w-7 h-7 text-xs';

  const panel = (
    <div
      ref={panelRef}
      role="menu"
      aria-label="Account menu"
      className={`w-56 overflow-hidden rounded-2xl border border-black/[0.08] bg-white shadow-xl shadow-black/15 ${
        resolvedPlacement === 'side' ? 'z-[220]' : 'absolute z-50'
      } ${
        resolvedPlacement === 'up'
          ? 'bottom-full right-0 mb-2'
          : resolvedPlacement === 'down'
            ? 'top-full right-0 mt-2'
            : ''
      }`}
      style={
        resolvedPlacement === 'side' && sidePos
          ? {
              position: 'fixed',
              top: sidePos.top,
              left: sidePos.left,
              transform: sidePos.transform,
            }
          : undefined
      }
    >
      <div className="flex items-center gap-3 border-b border-black/[0.06] px-4 py-3">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-slate-900 text-sm font-bold text-white">
          {initials}
        </div>
        <div className="min-w-0">
          {user.full_name && (
            <p className="truncate text-sm font-semibold text-slate-900">{user.full_name}</p>
          )}
          <p className="truncate text-xs text-slate-500">{user.email}</p>
        </div>
      </div>

      <div className="py-1">
        <Link
          to={dashboardHref || '/app'}
          role="menuitem"
          onClick={() => setOpen(false)}
          className="flex w-full items-center gap-2 px-4 py-2.5 text-sm font-medium text-slate-800 transition-colors hover:bg-slate-50"
        >
          <LayoutDashboard className="h-3.5 w-3.5 text-slate-400" />
          Dashboard
        </Link>
        {showPortalSwitch && (
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              savePortalPreference(user, 'realtor');
              setOpen(false);
              navigate('/app/listings');
            }}
            className="flex w-full items-center gap-2 px-4 py-2.5 text-sm font-medium text-slate-800 transition-colors hover:bg-slate-50"
          >
            <Building2 className="h-3.5 w-3.5 text-slate-400" />
            Realtor Dashboard
          </button>
        )}
        {!dashboardHref && (
          <div className="flex items-center gap-2 px-4 py-2 text-xs text-slate-400">
            <User className="h-3.5 w-3.5" />
            Buyer
          </div>
        )}
        {isPlatformAdmin(user) && (
          <Link
            to="/admin"
            role="menuitem"
            onClick={() => setOpen(false)}
            className="flex w-full items-center gap-2 px-4 py-2.5 text-sm font-medium text-slate-800 transition-colors hover:bg-slate-50"
          >
            <Shield className="h-3.5 w-3.5 text-slate-400" />
            Admin
          </Link>
        )}
        <button
          type="button"
          role="menuitem"
          onClick={() => logout()}
          className="flex w-full items-center gap-2 px-4 py-2.5 text-sm font-medium text-rose-600 transition-colors hover:bg-rose-50"
        >
          <LogOut className="h-3.5 w-3.5" />
          Log out
        </button>
      </div>
    </div>
  );

  return (
    <div className="relative" ref={menuRef}>
      <button
        ref={triggerRef}
        type="button"
        onClick={() => setOpen((o) => !o)}
        className={
          avatarOnly
            ? 'rounded-full transition-opacity hover:opacity-90'
            : useCompactTrigger
              ? triggerClassName
              : `flex items-center gap-2 rounded-xl px-2 py-1.5 transition-all ${
                  isLight ? 'hover:bg-black/5' : 'bg-white/15 hover:bg-white/25'
                }`
        }
        style={useCompactTrigger && isLight ? { color: '#4a4a6a' } : undefined}
        aria-label="Account menu"
        aria-expanded={open}
        aria-haspopup="menu"
      >
        <div
          className={`flex shrink-0 items-center justify-center rounded-full bg-slate-900 font-bold text-white ${avatarSizeClass}`}
        >
          {avatarOnly ? initials[0] : !useCompactTrigger ? initials : initials[0]}
        </div>
        {!avatarOnly && (
          <>
            <span
              className={`truncate ${
                useCompactTrigger
                  ? 'text-sm'
                  : `hidden max-w-[100px] text-xs font-semibold sm:block ${
                      isLight ? 'text-[#1a1a2e]' : 'text-white'
                    }`
              }`}
            >
              {triggerLabel}
            </span>
            {!useCompactTrigger && (
              <ChevronDown
                className={`h-3.5 w-3.5 transition-transform ${open ? 'rotate-180' : ''} ${
                  isLight ? 'text-[#4a4a6a]' : 'text-white/70'
                }`}
              />
            )}
          </>
        )}
      </button>

      {open &&
        (resolvedPlacement === 'side'
          ? sidePos
            ? createPortal(panel, document.body)
            : null
          : panel)}
    </div>
  );
}
