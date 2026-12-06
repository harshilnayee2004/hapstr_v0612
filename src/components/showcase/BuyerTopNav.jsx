import { Eye, Sparkles } from 'lucide-react';
import { Link } from 'react-router-dom';
import HapstrLogo from '@/components/brand/HapstrLogo';
import BuyerProfileMenu from './BuyerProfileMenu';

const TABS = [
  { id: 'property', label: 'Property' },
  { id: 'neighborhood', label: 'Neighborhood' },
  { id: 'discussion', label: 'Discussion' },
];

export default function BuyerTopNav({ showcase, activeTab, onTabChange, cesiumViewerRef, showDiscussionTab = true }) {
  const tabs = showDiscussionTab
    ? TABS
    : TABS.filter((tab) => tab.id !== 'discussion');
  return (
    <div className="absolute top-0 left-0 right-0 z-20 pointer-events-none">
      {/* Top gradient */}
      <div className="absolute inset-0 h-20 pointer-events-none"
        style={{ background: 'linear-gradient(to bottom, rgba(0,0,0,0.65) 0%, transparent 100%)' }} />

      <div className="relative pointer-events-auto flex items-center justify-between px-4 py-3">
        {/* Logo */}
        <HapstrLogo to="/buyer-open-house" height={32} variant="pink" className="drop-shadow-sm" />

        {/* Center tabs */}
        <div className="flex items-center gap-1 px-1 py-1 rounded-2xl"
          style={{ background: 'rgba(0,0,0,0.45)', backdropFilter: 'blur(12px)', border: '1px solid rgba(255,255,255,0.1)' }}>
          {tabs.map(tab => (
            <button
              key={tab.id}
              onClick={() => onTabChange(tab.id)}
              className={`px-4 py-1.5 rounded-xl text-xs font-semibold transition-all ${
                activeTab === tab.id
                  ? 'bg-primary text-white shadow-lg'
                  : 'text-white/60 hover:text-white'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Right side */}
        <div className="flex items-center gap-2 shrink-0">
          {showcase?.share_token && (
            <Link
              to={`/workspace/${showcase.share_token}`}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold text-white/80 hover:text-white transition-all"
              style={{ background: 'rgba(0,0,0,0.45)', backdropFilter: 'blur(12px)', border: '1px solid rgba(255,255,255,0.1)' }}
            >
              <Sparkles className="w-3.5 h-3.5" />
              New UI
            </Link>
          )}
          {showcase && (
            <span className="hidden sm:flex items-center gap-1 text-xs text-white/60">
              <Eye className="w-3.5 h-3.5" />{showcase.view_count || 0}
            </span>
          )}
          <BuyerProfileMenu dashboardHref="/my-properties" />
        </div>
      </div>
    </div>
  );
}