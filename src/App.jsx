import { Toaster } from "@/components/ui/toaster"
import { QueryClientProvider } from '@tanstack/react-query'
import { queryClientInstance } from '@/lib/query-client'
import { BrowserRouter as Router, Route, Routes, Navigate, useLocation, useParams, useSearchParams } from 'react-router-dom';
import PageNotFound, { WorkspaceNotFound } from './lib/PageNotFound';
import { AuthProvider, useAuth } from '@/lib/AuthContext';
import UserNotRegisteredError from '@/components/UserNotRegisteredError';
import ProtectedRoute from '@/components/ProtectedRoute';
import PortalGate from '@/components/PortalGate';
import AppErrorBoundary from '@/components/AppErrorBoundary';
import AnalyticsTracker from '@/components/AnalyticsTracker';
import { I18nProvider } from '@/lib/i18n';

// Layout
import AppLayout from './components/AppLayout';
import { WorkspaceBootSkeleton } from './components/workspace-shell/PageSkeleton';
import { workspaceOf } from './lib/workspaceRoutes';

// Workspace pages are code-split; the shell's Suspense keeps the frame visible while they load.
import {
  Dashboard, ShowcaseStudio, MapView, BuyerIntelligence, Analytics, SettingsPage, PropertyDetail,
  Listings, ListingHistory, OpenHouses, OpenHouseActivity, Messages,
  MyProperties, BuyerMessages, Buyer3DMap, BuyerBusinessCards, CompareHomes, CollectListings,
  Affordability, GenerateOffer, BuyerOpenHouses, BuyerCalendar, SharedByRealtor,
} from './routes/lazyPages';

// Pages
import FamilyWorkspace from './pages/FamilyWorkspace';
import OpenHouseWall from './pages/OpenHouseWall';
import SharedFolderView from './pages/SharedFolderView';
import SharedTourItem from '@/pages/SharedTourItem';
import TourFolderChat from '@/pages/TourFolderChat';
import ItemInviteLoginRedirect from '@/components/openhouse/ItemInviteLoginRedirect';
import ChoosePortal from './pages/ChoosePortal';
import VirtualPresence from './pages/VirtualPresence';
import BuyerAlignment from './pages/BuyerAlignment';
import FreeStart from './pages/FreeStart';
import FloorPlanWizard from './pages/FloorPlanWizard';
import RealtorFunnel from './pages/RealtorFunnel';
import DevLandingDesign from './pages/DevLandingDesign';
import DemoDisclosures from './pages/DemoDisclosures';
import DemoBuyers from './pages/DemoBuyers';
import SellerCalculator from './pages/SellerCalculator';

import BuyerLayout from './components/buyer/BuyerLayout';
import GlobalFeedbackButton from './components/feedback/GlobalFeedbackButton';
import AdminRoute from './components/AdminRoute';
import AdminFeedback from './pages/admin/AdminFeedback';
import AdminAcceptInvitePage from './pages/admin/AdminAcceptInvitePage';
import AdminLayout from './features/admin/components/AdminLayout';
import AdminDashboardPage from './features/admin/pages/AdminDashboardPage';
import AdminUsersPage from './features/admin/pages/AdminUsersPage';
import AdminUserProfilePage from './features/admin/pages/AdminUserProfilePage';
import AdminCompaniesPage from './features/admin/pages/AdminCompaniesPage';
import AdminListingsPage from './features/admin/pages/AdminListingsPage';
import AdminFoldersPage from './features/admin/pages/AdminFoldersPage';
import AdminListingHistoryPage from './features/admin/pages/AdminListingHistoryPage';
import AdminWorkspacesPage from './features/admin/pages/AdminWorkspacesPage';
import AdminAnalyticsPage from './features/admin/pages/AdminAnalyticsPage';
import AdminProductIntelligencePage from './features/admin/pages/AdminProductIntelligencePage';
import AdminBillingPage from './features/admin/pages/AdminBillingPage';
import AdminIntegrationsPage from './features/admin/pages/AdminIntegrationsPage';
import AdminSupportPage from './features/admin/pages/AdminSupportPage';
import AdminFeatureFlagsPage from './features/admin/pages/AdminFeatureFlagsPage';
import AdminSystemHealthPage from './features/admin/pages/AdminSystemHealthPage';
import AdminSettingsPage from './features/admin/pages/AdminSettingsPage';
import AdminInternalAccountsPage from './features/admin/pages/AdminInternalAccountsPage';
import HapstrMoveAnalytics from './pages/admin/HapstrMoveAnalytics';



// Auth pages
import Login from './pages/Login';
import Register from './pages/Register';
import ForgotPassword from './pages/ForgotPassword';
import ResetPassword from './pages/ResetPassword';
import PrivacyPolicy from './pages/PrivacyPolicy';
import OAuthConsent from './pages/OAuthConsent';
import { adminLocalPreviewEnabled } from './lib/adminLocalPreview';

function OpenHouseAlbumRedirect() {
  const { token } = useParams();
  return <Navigate to={`/open-house/${token}`} replace />;
}

function ViewToWorkspaceRedirect() {
  const { token, slug } = useParams();
  const [searchParams] = useSearchParams();
  const next = new URLSearchParams(searchParams);
  if (slug && !next.has('slug')) next.set('slug', slug);
  const qs = next.toString();
  return <Navigate to={`/workspace/${token}${qs ? `?${qs}` : ''}`} replace />;
}

function LoginRedirect() {
  const location = useLocation();
  const next = `${location.pathname}${location.search || ''}`;
  return <Navigate to={`/login?redirect=${encodeURIComponent(next)}`} replace />;
}

const AuthenticatedApp = () => {
  const { isLoadingAuth, isLoadingPublicSettings, authError } = useAuth();
  const { pathname } = useLocation();
  const inWorkspace = Boolean(workspaceOf(pathname));

  if (isLoadingPublicSettings || isLoadingAuth) {
    if (inWorkspace) return <WorkspaceBootSkeleton />;
    return (
      <div className="fixed inset-0 flex items-center justify-center bg-background">
        <div className="w-8 h-8 border-4 border-muted border-t-primary rounded-full animate-spin"></div>
      </div>
    );
  }

  if (authError?.type === 'user_not_registered') {
    return <UserNotRegisteredError />;
  }
  // Do not globally redirect on auth_required — that locked the landing page when a
  // stale JWT poisoned public-settings. ProtectedRoute still gates /app, /seller, etc.

  return (
    <Routes>
      {/* Public / Marketing — root redirects to buyer landing */}
      <Route path="/" element={<Navigate to="/buyer-open-house" replace />} />

      <Route path="/virtual-presence" element={<VirtualPresence />} />
      <Route path="/buyer-alignment" element={<BuyerAlignment />} />
      <Route path="/dev/landing-design" element={<DevLandingDesign />} />
      <Route path="/demo/disclosures" element={<DemoDisclosures />} />
      <Route path="/demo/buyers" element={<DemoBuyers />} />
      <Route path="/view/:token" element={<ViewToWorkspaceRedirect />} />
      <Route path="/view/:token/:slug" element={<ViewToWorkspaceRedirect />} />
      <Route path="/workspace/:token" element={<FamilyWorkspace />} />
      <Route path="/open-house/:token" element={<OpenHouseWall />} />
      <Route path="/open-house/:token/album/:albumToken" element={<OpenHouseAlbumRedirect />} />
      <Route path="/shared-folder/:albumToken" element={<SharedFolderView />} />
      <Route path="/buyer-open-house" element={<FreeStart />} />
      <Route path="/hapstr-privacy-policy.html" element={<PrivacyPolicy />} />
      <Route path="/buyer-open-house/floor-plan" element={<FloorPlanWizard />} />
      <Route path="/seller-calculator" element={<SellerCalculator />} />
      <Route path="/realtor-funnel" element={<RealtorFunnel />} />
      <Route path="/login" element={<Login />} />
      <Route path="/register" element={<Register />} />
      <Route path="/forgot-password" element={<ForgotPassword />} />
      <Route path="/reset-password" element={<ResetPassword />} />
      {/* MCP OAuth consent — outside ProtectedRoute; the page handles the signed-out case itself */}
      <Route path="/oauth/consent" element={<OAuthConsent />} />

      <Route element={<ProtectedRoute unauthenticatedElement={<ItemInviteLoginRedirect />} />}>
        <Route path="/shared-tour-item/:inviteToken" element={<SharedTourItem />} />
        <Route path="/tour-chat/:albumId" element={<TourFolderChat />} />
      </Route>



      {/* Post-login portal selection */}
      <Route element={<ProtectedRoute unauthenticatedElement={<Navigate to="/login" replace />} />}>
        <Route path="/choose-portal" element={<ChoosePortal />} />
      </Route>

      {/* Buyer portal — protected */}
      {/* Buyer workspace — guest claim OR authenticated (same as realtor shell). */}
      <Route element={<ProtectedRoute allowGuest fallback={<WorkspaceBootSkeleton />} unauthenticatedElement={<Navigate to="/login" replace />} />}>
        <Route element={<PortalGate portal="buyer" />}>
        <Route element={<BuyerLayout />}>
          <Route path="/my-properties/map" element={<Buyer3DMap />} />
          <Route path="/my-properties/compare" element={<CompareHomes />} />
          <Route path="/my-properties/affordability" element={<Affordability />} />
          <Route path="/my-properties/offer" element={<GenerateOffer />} />
          <Route path="/my-properties/collect" element={<CollectListings />} />
          <Route path="/my-properties/open-houses" element={<BuyerOpenHouses />} />
          <Route path="/my-properties/calendar" element={<BuyerCalendar />} />
          <Route path="/my-properties/shared" element={<SharedByRealtor />} />
          <Route path="/my-properties" element={<Navigate to="/my-properties/dashboard" replace />} />
          <Route path="/my-properties/dashboard" element={<MyProperties />} />
          <Route path="/my-properties/messages" element={<BuyerMessages />} />
          <Route path="/my-properties/business-cards" element={<BuyerBusinessCards />} />
          <Route path="/my-properties/*" element={<WorkspaceNotFound workspace="buyer" />} />
        </Route>
        </Route>
      </Route>

      {/* Realtor workspace — guest claim OR authenticated */}
      <Route element={<ProtectedRoute allowGuest fallback={<WorkspaceBootSkeleton />} unauthenticatedElement={<Navigate to="/login" replace />} />}>
        <Route element={<PortalGate portal="realtor" />}>
        <Route element={<AppLayout />}>
          <Route path="/app" element={<Dashboard />} />
          <Route path="/app/showcase" element={<ShowcaseStudio />} />
          <Route path="/app/listings" element={<Listings />} />
          <Route path="/app/listing-history" element={<ListingHistory />} />
          <Route path="/app/open-houses" element={<OpenHouses />} />
          <Route path="/app/open-houses/:id" element={<OpenHouseActivity />} />
          <Route path="/app/map" element={<MapView />} />
          <Route path="/app/settings" element={<SettingsPage />} />
          <Route path="/app/property/:id" element={<PropertyDetail />} />
          {/* Orphans (no link anywhere in the app) → realtor home. */}
          <Route path="/app/search" element={<Navigate to="/app" replace />} />
          <Route path="/app/marketing" element={<Navigate to="/app" replace />} />
          <Route path="/app/home" element={<Navigate to="/app" replace />} />
          <Route path="/app/dashboard" element={<Navigate to="/app" replace />} />
          <Route path="/app/*" element={<WorkspaceNotFound workspace="realtor" />} />
        </Route>
        </Route>
      </Route>

      {/* Realtor insights — real auth only (buyer leads conversion gate) */}
      <Route element={<ProtectedRoute fallback={<WorkspaceBootSkeleton />} unauthenticatedElement={<LoginRedirect />} />}>
        <Route element={<PortalGate portal="realtor" />}>
        <Route element={<AppLayout />}>
          <Route path="/app/buyer-intelligence" element={<BuyerIntelligence />} />
          <Route path="/app/analytics" element={<Analytics />} />

          <Route path="/app/messages" element={<Messages />} />

        </Route>
        </Route>
      </Route>

      {/* HapSTR platform admin dashboard */}
      {/* Guests reach /admin only with the explicit local preview opt-in (VITE_ADMIN_LOCAL_PREVIEW, DEV + localhost). */}
      <Route
        element={
          <ProtectedRoute
            allowGuest={adminLocalPreviewEnabled()}
            unauthenticatedElement={<Navigate to="/login" replace />}
          />
        }
      >
        <Route element={<AdminRoute />}>
          <Route path="/admin/accept-invite" element={<AdminAcceptInvitePage />} />
          <Route element={<AdminLayout />}>
            <Route path="/admin" element={<AdminDashboardPage />} />
            <Route path="/admin/users" element={<AdminUsersPage />} />
            <Route path="/admin/users/:id" element={<AdminUserProfilePage />} />
            <Route path="/admin/companies" element={<AdminCompaniesPage />} />
            <Route path="/admin/listings" element={<AdminListingsPage />} />
            <Route path="/admin/folders" element={<AdminFoldersPage />} />
            <Route path="/admin/listing-history" element={<AdminListingHistoryPage />} />
            <Route path="/admin/workspaces" element={<AdminWorkspacesPage />} />
            <Route path="/admin/ai" element={<Navigate to="/admin" replace />} />
            <Route path="/admin/analytics" element={<AdminAnalyticsPage />} />
            <Route path="/admin/heatmap" element={<Navigate to="/admin" replace />} />
            <Route path="/admin/product-intelligence" element={<AdminProductIntelligencePage />} />
            <Route path="/admin/billing" element={<AdminBillingPage />} />
            <Route path="/admin/integrations" element={<AdminIntegrationsPage />} />
            <Route path="/admin/feedback" element={<AdminFeedback />} />
            <Route path="/admin/support" element={<AdminSupportPage />} />
            <Route path="/admin/feature-flags" element={<AdminFeatureFlagsPage />} />
            <Route path="/admin/system-health" element={<AdminSystemHealthPage />} />
            <Route path="/admin/settings" element={<AdminSettingsPage />} />
            <Route path="/admin/settings/internal" element={<AdminInternalAccountsPage />} />
            <Route path="/admin/hapstr-move" element={<HapstrMoveAnalytics />} />
          </Route>
        </Route>
      </Route>

      {/* Legacy Feedback Admin path → Admin Dashboard */}
      <Route element={<ProtectedRoute unauthenticatedElement={<Navigate to="/login" replace />} />}>
        <Route element={<AdminRoute />}>
          <Route path="/app/admin/feedback" element={<Navigate to="/admin/feedback" replace />} />
        </Route>
      </Route>



      <Route path="*" element={<PageNotFound />} />
    </Routes>
  );
};

function App() {
  return (
    <I18nProvider>
    <AuthProvider>
      <QueryClientProvider client={queryClientInstance}>
        <Router>
          <AppErrorBoundary>
            <AnalyticsTracker />
            <AuthenticatedApp />
            {/* Ask AI button temporarily hidden. */}
          </AppErrorBoundary>
        </Router>
        <Toaster />
      </QueryClientProvider>
    </AuthProvider>
    </I18nProvider>
  )
}

export default App