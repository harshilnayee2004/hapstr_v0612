import { useEffect, useState } from 'react';
import { Funnel, FunnelChart, LabelList, ResponsiveContainer, Tooltip } from 'recharts';
import { Loader2, Users, Link as LinkIcon, Box, Share2, UserPlus, UsersRound, StickyNote } from 'lucide-react';
import { base44 } from '@/api/base44Client';

const TEST_PATTERNS = ['agent debug', 'sample home', 'test', 'demo street', '123 test'];
const SOCIAL_PLATFORMS = ['linkedin', 'twitter', 'instagram', 'tiktok', 'facebook', 'other'];

function isTestShowcase(s) {
  const t = (s.title || '').toLowerCase();
  const a = (s.address || '').toLowerCase();
  return TEST_PATTERNS.some((p) => t.includes(p) || a.includes(p));
}

async function buildFunnel() {
  const [showcases, history, links, buyers, invites, comments] = await Promise.all([
    base44.entities.Showcase.list('-created_date', 500),
    base44.entities.ListingURLHistory.list('-created_date', 500),
    base44.entities.TrackableLink.list('-created_date', 500),
    base44.entities.BuyerLead.list('-created_date', 500),
    base44.entities.ClassicWorkspaceInvite.list('-created_date', 500),
    base44.entities.ClassicWorkspaceComment.list('-created_date', 500),
  ]);

  const testIds = new Set(showcases.filter(isTestShowcase).map((s) => s.id));
  const realShowcases = showcases.filter((s) => !isTestShowcase(s));

  // 1. Total realtors (distinct accounts with real listings)
  const realtorIds = new Set(realShowcases.map((s) => s.created_by_id).filter(Boolean));

  // 2. Pasted listing links (distinct realtors who pasted a URL)
  const pasted = history.filter((h) => h.source === 'pasted_url' && h.realtor_id && !testIds.has(h.showcase_id));
  const pastedRealtors = new Set(pasted.map((h) => h.realtor_id));

  // 3. Uploaded 3D files (distinct realtors with a model_url)
  const modelRealtors = new Set(
    realShowcases.filter((s) => s.model_url).map((s) => s.created_by_id).filter(Boolean)
  );

  // 4. Copied links & shared to social (distinct realtors with any share action)
  const socialLinks = links.filter(
    (l) => SOCIAL_PLATFORMS.includes((l.platform || '').toLowerCase()) && !testIds.has(l.showcase_id)
  );
  const shareHistory = history.filter(
    (h) => ['share_modal', 'social', 'qr', 'email'].includes(h.source) && !testIds.has(h.showcase_id)
  );
  const sharedRealtors = new Set(
    [...socialLinks, ...shareHistory]
      .map((l) => l.realtor_id || realShowcases.find((s) => s.id === l.showcase_id)?.created_by_id)
      .filter(Boolean)
  );

  // 5. Buyers who joined (Google-authenticated check-ins, excluding test names)
  const realBuyers = buyers.filter((b) => {
    const name = (b.lead_name || '').toLowerCase();
    return !['test', 'demo', 'john john', 'sample'].some((p) => name.includes(p));
  });
  const buyersJoined = realBuyers.filter((b) => b.auth_method && b.auth_method !== 'Unknown');

  // 6. Invited families (distinct buyers who sent at least one invite)
  const realInvites = invites.filter((i) => !testIds.has(i.showcase_id));
  const inviters = new Set(realInvites.map((i) => i.inviter_id).filter(Boolean));

  // 7. Left notes (distinct authors of comments/messages on real showcases)
  const realComments = comments.filter((c) => !testIds.has(c.showcase_id));
  const noteAuthors = new Set(
    realComments.map((c) => c.author_id || c.author_name).filter(Boolean)
  );

  return [
    { name: 'Realtors', value: realtorIds.size, fill: '#1A1A2E', icon: 'users' },
    { name: 'Pasted links', value: pastedRealtors.size, fill: '#F97316', icon: 'link' },
    { name: 'Uploaded 3D', value: modelRealtors.size, fill: '#8B5CF6', icon: 'box' },
    { name: 'Shared to social', value: sharedRealtors.size, fill: '#3B82F6', icon: 'share' },
    { name: 'Buyers joined', value: buyersJoined.length, fill: '#10B981', icon: 'userplus' },
    { name: 'Invited family', value: inviters.size, fill: '#EAB308', icon: 'usersround' },
    { name: 'Left notes', value: noteAuthors.size, fill: '#EC4899', icon: 'note' },
  ];
}

const ICONS = {
  users: Users,
  link: LinkIcon,
  box: Box,
  share: Share2,
  userplus: UserPlus,
  usersround: UsersRound,
  note: StickyNote,
};

export default function RealtorFunnel() {
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    buildFunnel().then(setData).catch((e) => setError(e.message || 'Failed to load'));
  }, []);

  if (error) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center p-6">
        <p className="text-destructive text-sm">{error}</p>
      </div>
    );
  }

  if (!data) {
    return (
      <div className="min-h-screen bg-background flex flex-col items-center justify-center gap-3">
        <Loader2 className="w-8 h-8 text-primary animate-spin" />
        <p className="text-sm text-muted-foreground">Building funnel…</p>
      </div>
    );
  }

  const maxVal = Math.max(...data.map((d) => d.value), 1);

  return (
    <div className="min-h-screen bg-background text-foreground px-4 py-8 sm:px-6 lg:px-8">
      <div className="max-w-3xl mx-auto">
        <header className="mb-6">
          <h1 className="font-display text-2xl font-bold">Realtor Adoption Funnel</h1>
          <p className="text-sm text-muted-foreground mt-1">
            From onboarding to buyer engagement — internal test users excluded.
          </p>
        </header>

        {/* Horizontal bar funnel — clearer than a recharts FunnelChart for 7 steps */}
        <div className="space-y-3">
          {data.map((step, i) => {
            const widthPct = (step.value / maxVal) * 100;
            const Icon = ICONS[step.icon];
            const prevValue = i > 0 ? data[i - 1].value : step.value;
            const dropPct = i > 0 && prevValue > 0 ? Math.round((1 - step.value / prevValue) * 100) : null;
            return (
              <div key={step.name} className="flex items-center gap-3">
                <div className="w-32 sm:w-40 shrink-0 flex items-center gap-2">
                  <Icon className="w-4 h-4 shrink-0" style={{ color: step.fill }} />
                  <span className="text-xs sm:text-sm font-medium text-foreground/90 truncate">
                    {step.name}
                  </span>
                </div>
                <div className="flex-1 relative">
                  <div
                    className="h-9 rounded-lg flex items-center px-3 transition-all"
                    style={{
                      width: `${Math.max(widthPct, 8)}%`,
                      backgroundColor: step.fill,
                    }}
                  >
                    <span className="text-sm font-bold text-white tabular-nums">{step.value}</span>
                  </div>
                  {dropPct !== null && dropPct > 0 && (
                    <span className="absolute right-2 top-1/2 -translate-y-1/2 text-[11px] text-muted-foreground">
                      −{dropPct}%
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {/* Summary table */}
        <div className="mt-8 rounded-xl border border-border overflow-hidden">
          <table className="w-full text-sm">
            <thead className="bg-secondary/50">
              <tr className="text-left text-xs uppercase tracking-wider text-muted-foreground">
                <th className="px-4 py-2.5 font-medium">Stage</th>
                <th className="px-4 py-2.5 font-medium text-right">Count</th>
                <th className="px-4 py-2.5 font-medium text-right">Conv. rate</th>
              </tr>
            </thead>
            <tbody>
              {data.map((step, i) => {
                const rate = i === 0 ? 100 : data[0].value > 0 ? Math.round((step.value / data[0].value) * 100) : 0;
                return (
                  <tr key={step.name} className="border-t border-border/60">
                    <td className="px-4 py-2.5 text-foreground/90">{step.name}</td>
                    <td className="px-4 py-2.5 text-right tabular-nums font-semibold">{step.value}</td>
                    <td className="px-4 py-2.5 text-right tabular-nums text-muted-foreground">{rate}%</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        <p className="text-xs text-muted-foreground mt-4 leading-relaxed">
          Excludes listings titled “Agent debug”, “Sample Home”, “123 Test St”, and “123 Demo Street”.
          “Left notes” counts distinct authors of workspace comments/messages on real showcases.
        </p>
      </div>
    </div>
  );
}