import { useEffect, useState } from 'react';
import { Loader2, Settings, User } from 'lucide-react';
import { base44 } from '@/api/base44Client';
import { toast } from '@/components/ui/use-toast';
import { useAuth } from '@/lib/AuthContext';
import { useWorkspaceMode } from '@/hooks/useWorkspaceMode';
import RealtorProfileMediaForm from '@/components/realtor/RealtorProfileMediaForm';
import { getRealtorProfileMedia } from '@/lib/realtorProfile';

export default function SettingsPage() {
  const { user, checkUserAuth } = useAuth();
  const { isDemo } = useWorkspaceMode();
  const [fullName, setFullName] = useState(user?.full_name || '');
  const [savingName, setSavingName] = useState(false);
  const media = getRealtorProfileMedia(user, { isDemo });

  useEffect(() => {
    setFullName(user?.full_name || '');
  }, [user?.full_name]);

  const handleSaveAccount = async () => {
    const next = fullName.trim();
    if (!next || isDemo) {
      toast({
        title: isDemo ? 'Demo workspace' : 'Name required',
        description: isDemo
          ? 'Profile name saves on live realtor accounts.'
          : 'Enter your full name.',
      });
      return;
    }
    setSavingName(true);
    try {
      await base44.auth.updateMe({ full_name: next });
      await checkUserAuth?.();
      toast({ title: 'Profile saved', description: 'Your name was updated.' });
    } catch (err) {
      toast({
        title: 'Save failed',
        description: err?.message || 'Could not update your profile.',
        variant: 'destructive',
      });
    } finally {
      setSavingName(false);
    }
  };

  return (
    <div className="p-6 max-w-3xl space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-foreground flex items-center gap-2">
          <Settings className="w-6 h-6 text-primary" />
          Profile &amp; settings
        </h1>
        <p className="text-sm text-muted-foreground mt-0.5">
          Manage your realtor identity, branding, and workspace preferences
        </p>
      </div>

      {/* Profile — person photo, business card, company logo */}
      <section className="bg-card border border-border/60 rounded-xl p-5 space-y-5">
        <div className="flex items-center gap-3 pb-3 border-b border-border/40">
          <div className="w-9 h-9 rounded-lg bg-primary/10 flex items-center justify-center">
            <User className="w-4 h-4 text-primary" />
          </div>
          <div className="min-w-0 flex-1">
            <h2 className="font-display font-semibold text-foreground">Profile</h2>
            <p className="text-xs text-muted-foreground">
              Photo, business card, and company logo shown to buyers
            </p>
          </div>
          {media.avatar_url ? (
            <img
              src={media.avatar_url}
              alt=""
              className="w-10 h-10 rounded-full object-cover border border-border/60 shrink-0"
            />
          ) : null}
        </div>

        <div className="grid sm:grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <label className="text-xs text-muted-foreground font-medium uppercase tracking-wider">
              Full Name
            </label>
            <input
              type="text"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="Your full name"
              className="w-full px-3 py-2 text-sm bg-secondary border border-border rounded-lg text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-primary"
            />
          </div>
          <div className="space-y-1.5">
            <label className="text-xs text-muted-foreground font-medium uppercase tracking-wider">
              Email
            </label>
            <input
              type="email"
              aria-label="Email"
              value={user?.email || ''}
              disabled
              className="w-full px-3 py-2 text-sm bg-secondary/50 border border-border rounded-lg text-muted-foreground cursor-not-allowed"
            />
          </div>
        </div>

        <div className="flex justify-end">
          <button
            type="button"
            onClick={handleSaveAccount}
            disabled={savingName || fullName.trim() === (user?.full_name || '').trim()}
            className="inline-flex items-center gap-2 px-4 py-2 bg-primary text-white rounded-lg text-sm font-medium hover:bg-primary/90 transition-colors disabled:opacity-60"
          >
            {savingName ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : null}
            Save
          </button>
        </div>

        <div className="pt-2 border-t border-border/40">
          <p className="text-xs font-semibold text-foreground">Brand assets</p>
          <p className="text-[13px] mb-3" style={{ color: 'var(--ds-text-2)' }}>
            Images save as soon as you upload them.
          </p>
          <RealtorProfileMediaForm
            user={user}
            onSaved={() => {
              checkUserAuth?.().catch(() => {});
            }}
          />
        </div>
      </section>

    </div>
  );
}
