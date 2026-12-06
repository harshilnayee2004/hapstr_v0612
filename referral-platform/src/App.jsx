import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from '@/context/AuthContext';
import { VerticalProvider } from '@/lib/verticalContext';
import { LoadingSpinner } from '@/components/ui/card';
import { pagesConfig } from '@/pages.config';

import Landing from '@/pages/Landing';
import Login from '@/pages/Login';
import Register from '@/pages/Register';
import Onboarding from '@/pages/Onboarding';
import Dashboard from '@/pages/Dashboard';
import ReferralsList from '@/pages/ReferralsList';
import NewReferral from '@/pages/NewReferral';
import ReferralDetail from '@/pages/ReferralDetail';
import Opportunities from '@/pages/Opportunities';
import AgentsMarketplace from '@/pages/AgentsMarketplace';
import AgentProfile from '@/pages/AgentProfile';
import Transactions from '@/pages/Transactions';
import Payments from '@/pages/Payments';
import Analytics from '@/pages/Analytics';
import Profile from '@/pages/Profile';
import Admin from '@/pages/Admin';
import FindSomeone from '@/pages/FindSomeone';
import MyNetwork from '@/pages/MyNetwork';
import Credits from '@/pages/Credits';
import Rewards from '@/pages/Rewards';
import ClaimPage from '@/pages/ClaimPage';
import InvitePage from '@/pages/InvitePage';
import PublicDemo from '@/pages/PublicDemo';
import Home from '@/pages/Home';

const { Pages, mainPage } = pagesConfig;
const MainPage = Pages[mainPage] || Landing;

function ProtectedRoute({ children, requireProfile = true }) {
  const { user, agent, loading, isDemo } = useAuth();
  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-soft">
        <LoadingSpinner />
      </div>
    );
  }
  if (!user) return <Navigate to="/login" replace />;
  if (requireProfile && !agent && !isDemo) return <Navigate to="/onboarding" replace />;
  return children;
}

function PublicRoute({ children }) {
  const { user, agent, loading } = useAuth();
  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-soft">
        <LoadingSpinner />
      </div>
    );
  }
  if (user && agent) return <Navigate to="/app" replace />;
  return children;
}

/**
 * Base44 Preview expects named pages at /PageName (from pages.config).
 * Product app routes stay under /app/* for the live SPA.
 */
export default function AppRouter() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <VerticalProvider>
          <Routes>
            {/* Preview / main page (Base44 mainPage) */}
            <Route path="/" element={<MainPage />} />

            {/* Base44 page-dropdown routes — enables Preview like HapSTR */}
            {Object.entries(Pages).map(([name, Page]) => (
              <Route key={name} path={`/${name}`} element={<Page />} />
            ))}

            {/* No Base44 sign-in — public product demo */}
            <Route path="/demo" element={<PublicDemo />} />
            <Route path="/preview" element={<PublicDemo />} />
            <Route path="/build" element={<PublicDemo />} />
            <Route path="/home" element={<Home />} />
            <Route path="/login" element={<PublicRoute><Login /></PublicRoute>} />
            <Route path="/register" element={<PublicRoute><Register /></PublicRoute>} />
            <Route path="/onboarding" element={<ProtectedRoute requireProfile={false}><Onboarding /></ProtectedRoute>} />

            <Route path="/app" element={<ProtectedRoute><Dashboard /></ProtectedRoute>} />
            <Route path="/app/find" element={<ProtectedRoute><FindSomeone /></ProtectedRoute>} />
            <Route path="/app/network" element={<ProtectedRoute><MyNetwork /></ProtectedRoute>} />
            <Route path="/app/credits" element={<ProtectedRoute><Credits /></ProtectedRoute>} />
            <Route path="/app/rewards" element={<ProtectedRoute><Rewards /></ProtectedRoute>} />
            <Route path="/app/referrals" element={<ProtectedRoute><ReferralsList /></ProtectedRoute>} />
            <Route path="/app/referrals/new" element={<ProtectedRoute><NewReferral /></ProtectedRoute>} />
            <Route path="/app/referrals/:id" element={<ProtectedRoute><ReferralDetail /></ProtectedRoute>} />
            <Route path="/app/opportunities" element={<ProtectedRoute><Opportunities /></ProtectedRoute>} />
            <Route path="/app/agents" element={<ProtectedRoute><AgentsMarketplace /></ProtectedRoute>} />
            <Route path="/app/agents/:id" element={<ProtectedRoute><AgentProfile /></ProtectedRoute>} />
            <Route path="/app/transactions" element={<ProtectedRoute><Transactions /></ProtectedRoute>} />
            <Route path="/app/payments" element={<ProtectedRoute><Payments /></ProtectedRoute>} />
            <Route path="/app/analytics" element={<ProtectedRoute><Analytics /></ProtectedRoute>} />
            <Route path="/app/profile" element={<ProtectedRoute><Profile /></ProtectedRoute>} />
            <Route path="/app/admin" element={<ProtectedRoute><Admin /></ProtectedRoute>} />

            <Route path="/claim/:token" element={<ClaimPage />} />
            <Route path="/invite/:token" element={<InvitePage />} />

            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </VerticalProvider>
      </AuthProvider>
    </BrowserRouter>
  );
}
