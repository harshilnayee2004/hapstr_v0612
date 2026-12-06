import { Link } from 'react-router-dom';
import { useMemo, useState } from 'react';
import { Link2, Maximize2, Minimize2, Share2, Sparkles } from 'lucide-react';
import { toast } from '@/components/ui/use-toast';

const MINIMIZED_KEY = 'hapstr-buyer-collab-popup-minimized-v1';

function readStoredMinimized() {
  try {
    return localStorage.getItem(MINIMIZED_KEY) === '1';
  } catch {
    return false;
  }
}

export default function BuyerCollabPromptPopup() {
  const [minimized, setMinimized] = useState(readStoredMinimized);

  const dashboardLink = useMemo(() => {
    if (typeof window === 'undefined') return '/my-properties';
    return new URL('/my-properties', window.location.origin).toString();
  }, []);

  const setMinimizedState = (next) => {
    setMinimized(next);
    try {
      localStorage.setItem(MINIMIZED_KEY, next ? '1' : '0');
    } catch {
      // ignore storage failures
    }
  };

  const handleGenerateCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(dashboardLink);
      toast({
        title: 'Link copied',
        description: 'Paste and send this link to your realtor so they can share listings to your dashboard.',
      });
    } catch {
      toast({
        title: 'Share link',
        description: dashboardLink,
      });
    }
  };

  if (minimized) {
    return (
      <>
        <style>{`
          @keyframes collabPulse {
            0% { box-shadow: 0 0 0 0 rgba(255,61,139,0.45); }
            50% { box-shadow: 0 0 0 8px rgba(255,61,139,0); }
            100% { box-shadow: 0 0 0 0 rgba(255,61,139,0); }
          }
        `}</style>
        <button
          type="button"
          onClick={() => setMinimizedState(false)}
          className="fixed right-4 bottom-20 lg:bottom-5 z-40 inline-flex items-center gap-2 rounded-full border border-primary/40 bg-card/95 px-4 py-2.5 text-sm font-semibold text-foreground backdrop-blur-sm hover:bg-card transition-colors"
          style={{ animation: 'collabPulse 2.3s infinite' }}
          title="Open collaboration prompt"
        >
          <Sparkles className="w-4 h-4 text-primary" />
          Open Collaboration Tips
          <Maximize2 className="w-3.5 h-3.5 text-muted-foreground" />
        </button>
      </>
    );
  }

  return (
    <>
      <style>{`
        @keyframes collabGlow {
          0% { box-shadow: 0 8px 28px rgba(255,61,139,0.15); }
          50% { box-shadow: 0 12px 36px rgba(139,92,246,0.22); }
          100% { box-shadow: 0 8px 28px rgba(255,61,139,0.15); }
        }
      `}</style>
      <div
        className="fixed right-4 bottom-20 lg:bottom-5 z-40 w-[min(92vw,420px)] rounded-2xl border border-primary/35 bg-card/95 backdrop-blur-sm"
        style={{ animation: 'collabGlow 2.8s ease-in-out infinite' }}
      >
        <div className="px-4 pt-4 pb-3">
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="text-sm font-bold text-foreground">Collaborate better with your realtor</p>
              <p className="text-xs text-muted-foreground mt-1 leading-relaxed">
                Ask your ongoing realtor to share listings here, and save Zillow/other URLs so AI can compare your options.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setMinimizedState(true)}
              className="p-1.5 rounded-lg text-muted-foreground hover:text-foreground hover:bg-secondary/60 transition-colors"
              title="Minimize"
            >
              <Minimize2 className="w-4 h-4" />
            </button>
          </div>
        </div>
        <div className="px-4 pb-4 grid gap-2">
          <button
            type="button"
            onClick={handleGenerateCopyLink}
            className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-primary text-white px-3 py-2.5 text-sm font-semibold hover:bg-primary/90 transition-colors"
          >
            <Share2 className="w-4 h-4" />
            Share to Realtor (Copy Link)
          </button>
          <Link
            to="/my-properties/collect"
            className="w-full inline-flex items-center justify-center gap-2 rounded-xl border border-border/60 bg-secondary/20 px-3 py-2.5 text-sm font-semibold text-foreground hover:bg-secondary/50 transition-colors"
          >
            <Link2 className="w-4 h-4" />
            Save Zillow / URL Listing
          </Link>
        </div>
      </div>
    </>
  );
}
