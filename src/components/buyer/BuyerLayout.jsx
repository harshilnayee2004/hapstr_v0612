import { useEffect, useState } from 'react';
import BuyerSidebarNav from './BuyerSidebarNav';
import { useBuyerUnreadCount } from '@/hooks/useUnreadMessageCount';
import WorkspaceMain from '@/components/workspace-shell/WorkspaceMain';
import WorkspaceTabBar from '@/components/workspace-shell/WorkspaceTabBar';
import WorkspaceMoreSheet from '@/components/workspace-shell/WorkspaceMoreSheet';
import { WorkspaceTopBar, WorkspaceBackRow } from '@/components/workspace-shell/WorkspaceTopBar';
import GuestClaimNotice from '@/components/GuestClaimNotice';
import { usePwaManifest } from '@/lib/pwa';
import { preloadWhenIdle } from '@/routes/lazyPages';
import { BUYER_TABS } from '@/lib/workspaceRoutes';

/** Buyer workspace shell — same frame as the realtor one (rail, top bar, tabs, menu sheet). */
export default function BuyerLayout() {
  const [collapsed, setCollapsed] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const unread = useBuyerUnreadCount();
  usePwaManifest('buyer');

  useEffect(() => preloadWhenIdle(BUYER_TABS.map((t) => t.path)), []);

  return (
    <div className="buyer-shell hs-shell flex h-[100dvh] overflow-hidden bg-[var(--hs-bg)] text-[var(--hs-text-1)]">
      {/* Daisy fix: desktop rail from 1024px; tablets (768-1023) get the phone shell instead of a squeezed sidebar. */}
      <div className="hidden lg:flex shrink-0">
        <BuyerSidebarNav collapsed={collapsed} onToggle={() => setCollapsed((v) => !v)} />
      </div>

      <div className="hs-column flex min-w-0 flex-1 flex-col overflow-hidden">
        <WorkspaceTopBar workspace="buyer" onOpenMore={() => setMoreOpen(true)} />
        <WorkspaceBackRow />
        <GuestClaimNotice />
        <WorkspaceMain className="pb-[calc(4.5rem+env(safe-area-inset-bottom))] lg:pb-0" />
      </div>

      <WorkspaceTabBar workspace="buyer" badges={{ messages: unread }} />
      <WorkspaceMoreSheet workspace="buyer" open={moreOpen} onOpenChange={setMoreOpen} />
    </div>
  );
}
