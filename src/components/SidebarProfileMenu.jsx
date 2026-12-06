import { useState, useEffect, useRef } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Settings, Bell, LogOut, ChevronUp, ChevronDown, Home } from "lucide-react";
import { getRealtorProfileMedia } from "@/lib/realtorProfile";
import { useWorkspaceMode } from "@/hooks/useWorkspaceMode";
import { useAuth } from "@/lib/AuthContext";
import { savePortalPreference } from "@/lib/portalPreference";

export default function SidebarProfileMenu({ collapsed }) {
  const { isDemo } = useWorkspaceMode();
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const menuRef = useRef(null);

  useEffect(() => {
    const handleClick = (e) => {
      if (menuRef.current && !menuRef.current.contains(e.target)) setOpen(false);
    };
    document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, []);

  const initials = user?.full_name
    ? user.full_name.split(" ").map((n) => n[0]).slice(0, 2).join("").toUpperCase()
    : user?.email?.[0]?.toUpperCase() || "?";
  const avatarUrl = getRealtorProfileMedia(user, { isDemo }).avatar_url;

  return (
    <div className="relative" ref={menuRef}>
      <button
        onClick={() => setOpen((o) => !o)}
        title={collapsed ? "Profile" : undefined}
        className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm text-sidebar-foreground hover:text-foreground hover:bg-sidebar-accent transition-all ${collapsed ? "justify-center" : ""}`}
      >
        {avatarUrl ? (
          <img
            src={avatarUrl}
            alt=""
            className="w-[18px] h-[18px] rounded-full object-cover shrink-0 border border-white/10"
          />
        ) : (
          <div className="w-[18px] h-[18px] rounded-full bg-primary flex items-center justify-center text-[9px] font-bold text-white shrink-0">
            {initials}
          </div>
        )}
        {!collapsed && (
          <>
            <span className="flex-1 text-left truncate">{user?.full_name || user?.email || "Profile"}</span>
            {open ? <ChevronDown style={{ width: 14, height: 14 }} /> : <ChevronUp style={{ width: 14, height: 14 }} />}
          </>
        )}
      </button>

      {open && (
        <div className={`absolute ${collapsed ? "left-full ml-2 bottom-0" : "bottom-full mb-1 left-0 right-0"} bg-card border border-border/60 rounded-xl shadow-2xl z-50 overflow-hidden w-52`}>
          {user && (
            <div className="px-4 py-3 border-b border-border/50 flex items-center gap-2.5">
              {avatarUrl ? (
                <img src={avatarUrl} alt="" className="w-8 h-8 rounded-full object-cover shrink-0" />
              ) : (
                <div className="w-8 h-8 rounded-full bg-primary flex items-center justify-center text-xs font-bold text-white shrink-0">
                  {initials}
                </div>
              )}
              <div className="min-w-0">
                <p className="text-sm font-semibold text-foreground truncate">{user.full_name || "User"}</p>
                <p className="text-xs text-muted-foreground truncate">{user.email}</p>
              </div>
            </div>
          )}

          <div className="py-1">
            {/* Profile and Settings were two items opening the same page — merged. */}
            <Link
              to="/app/settings"
              onClick={() => setOpen(false)}
              className="flex min-h-[44px] items-center gap-2.5 px-4 py-2.5 text-sm text-foreground hover:bg-accent transition-colors"
            >
              <Settings className="w-3.5 h-3.5 text-muted-foreground" />
              Profile &amp; settings
            </Link>
            <button
              type="button"
              disabled
              title="Coming soon"
              className="w-full flex items-center gap-2.5 px-4 py-2.5 text-sm text-muted-foreground/70 cursor-not-allowed"
            >
              <Bell className="w-3.5 h-3.5" />
              <span className="flex-1 text-left">Notifications</span>
              <span className="text-[10px] font-semibold uppercase tracking-wide">Soon</span>
            </button>
            <button
              type="button"
              onClick={() => {
                if (user) savePortalPreference(user, 'buyer');
                setOpen(false);
                navigate('/my-properties/dashboard');
              }}
              className="w-full flex items-center gap-2.5 px-4 py-2.5 text-sm text-foreground hover:bg-accent transition-colors"
            >
              <Home className="w-3.5 h-3.5 text-muted-foreground" />
              Buyer home
            </button>

            <div className="border-t border-border/50 my-1" />

            <button
              onClick={() => logout()}
              className="w-full flex items-center gap-2.5 px-4 py-2.5 text-sm text-destructive hover:bg-destructive/10 transition-colors"
            >
              <LogOut className="w-3.5 h-3.5" />
              Sign Out
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
