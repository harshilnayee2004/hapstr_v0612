/**
 * Base44 page registry — powers Preview, the page dropdown, and Apps card.
 * Product deep-links (/app/...) stay in App.jsx.
 */
import Landing from './pages/Landing';
import Home from './pages/Home';
import PublicDemo from './pages/PublicDemo';
import Login from './pages/Login';
import Register from './pages/Register';
import Dashboard from './pages/Dashboard';
import NewReferral from './pages/NewReferral';
import ReferralsList from './pages/ReferralsList';
import Opportunities from './pages/Opportunities';
import FindSomeone from './pages/FindSomeone';
import MyNetwork from './pages/MyNetwork';
import AgentsMarketplace from './pages/AgentsMarketplace';
import Profile from './pages/Profile';
import Admin from './pages/Admin';
import Credits from './pages/Credits';
import Rewards from './pages/Rewards';

export const PAGES = {
  Landing,
  Home,
  PublicDemo,
  Login,
  Register,
  Dashboard,
  NewReferral,
  ReferralsList,
  Opportunities,
  FindSomeone,
  MyNetwork,
  AgentsMarketplace,
  Profile,
  Admin,
  Credits,
  Rewards,
};

export const pagesConfig = {
  mainPage: 'Landing',
  Pages: PAGES,
};
