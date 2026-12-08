import { useEffect, useState } from "react";
import { useLocation } from "react-router-dom";
import SidebarNav from "./SidebarNav";
import RealtorProfileOnboardingModal from "@/components/realtor/RealtorProfileOnboardingModal";
import {
  consumeProfileOnboardingPending,
  PROFILE_ONBOARDING_EVENT,
} from "@/lib/realtorProfile";
import { useRealtorUnreadCount } from "@/hooks/useUnreadMessageCount";
import WorkspaceMain from "@/components/workspace-shell/WorkspaceMain";
import WorkspaceTabBar from "@/components/workspace-shell/WorkspaceTabBar";
import WorkspaceMoreSheet from "@/components/workspace-shell/WorkspaceMoreSheet";
import { WorkspaceTopBar, WorkspaceBackRow } from "@/components/workspace-shell/WorkspaceTopBar";
import GuestClaimNotice from "@/components/GuestClaimNotice";
import { usePwaManifest } from "@/lib/pwa";
import { preloadWhenIdle } from "@/routes/lazyPages";
import { REALTOR_TABS } from "@/lib/workspaceRoutes";

/**
 * Realtor workspace shell: side rail (md+), phone top bar + bottom tabs + menu sheet.
 * Styling stays token-based (--hs-* in index.css) so page redesigns can sit on top.
 */
export default function AppLayout() {
  const [collapsed, setCollapsed] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const [showProfileOnboarding, setShowProfileOnboarding] = useState(false);
  const { pathname } = useLocation();
  const unread = useRealtorUnreadCount();
  usePwaManifest("realtor");

  useEffect(() => {
    if (consumeProfileOnboardingPending()) {
      setShowProfileOnboarding(true);
    }
  }, [pathname]);

  useEffect(() => {
    const open = () => setShowProfileOnboarding(true);
    window.addEventListener(PROFILE_ONBOARDING_EVENT, open);
    return () => window.removeEventListener(PROFILE_ONBOARDING_EVENT, open);
  }, []);

  useEffect(() => preloadWhenIdle(REALTOR_TABS.map((t) => t.path)), []);

  return (
    <div className="realtor-shell hs-shell flex h-[100dvh] overflow-hidden bg-[var(--hs-bg)] text-[var(--hs-text-1)]">
      {/* Daisy fix: desktop rail from 1024px; tablets (768-1023) get the phone shell instead of a squeezed sidebar. */}
      <div className="hidden lg:flex shrink-0">
        <SidebarNav collapsed={collapsed} onToggle={() => setCollapsed(!collapsed)} />
      </div>

      <div className="hs-column flex min-w-0 flex-1 flex-col overflow-hidden">
        <WorkspaceTopBar workspace="realtor" onOpenMore={() => setMoreOpen(true)} />
        <WorkspaceBackRow />
        <GuestClaimNotice />
        <WorkspaceMain className="pb-[calc(4.5rem+env(safe-area-inset-bottom))] lg:pb-0" />
      </div>

      <WorkspaceTabBar workspace="realtor" badges={{ messages: unread }} />
      <WorkspaceMoreSheet workspace="realtor" open={moreOpen} onOpenChange={setMoreOpen} />

      {showProfileOnboarding ? (
        <RealtorProfileOnboardingModal onClose={() => setShowProfileOnboarding(false)} />
      ) : null}
    </div>
  );
}
