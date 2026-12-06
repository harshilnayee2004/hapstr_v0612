import { useState, useEffect } from 'react';
import { base44 } from '@/api/base44Client';
import {
  TrendingUp, Users, UsersRound, Star, Home, MessageCircle, Pin, Palette, Sparkles, Eye, Paintbrush,
} from 'lucide-react';
import { computeDemoWorkspaceStats } from '@/data/demoBuyerIntelligence';
import { listClassicWorkspaceComments } from '@/lib/classicWorkspaceApi';

const ROOM_LABELS = {
  general: 'General',
  kitchen: 'Kitchen',
  living_room: 'Living Room',
  master_bedroom: 'Master Bed',
  bedroom: 'Bedroom',
  bathroom: 'Bathroom',
  garage: 'Garage',
  garden: 'Garden',
  outdoor: 'Outdoor',
  other: 'Other',
};

export default function WorkspaceAnalytics({ showcase, isDemo = false, workspaceId = null }) {
  const [stats, setStats] = useState(null);

  useEffect(() => {
    if (isDemo) {
      setStats(computeDemoWorkspaceStats(showcase));
      return;
    }

    const load = async () => {
      const [invites, commentResult, designs] = await Promise.all([
        base44.entities.ClassicWorkspaceInvite.filter({ showcase_id: showcase.id }),
        listClassicWorkspaceComments({
          showcase_id: showcase.id,
          ...(workspaceId ? { classicworkspace_id: workspaceId } : {}),
          limit: 500,
        }),
        base44.entities.DesignIdea.filter({ showcase_id: showcase.id }),
      ]);
      const comments = commentResult.comments ?? [];

      const roomCounts = {};
      comments.forEach(c => { if (c.attachment) roomCounts[c.attachment] = (roomCounts[c.attachment] || 0) + 1; });
      const mostDiscussedRoom = Object.entries(roomCounts).sort((a, b) => b[1] - a[1])[0];

      const authorCounts = {};
      comments.forEach(c => { if (c.author_name) authorCounts[c.author_name] = (authorCounts[c.author_name] || 0) + 1; });
      const mostActiveParticipant = Object.entries(authorCounts).sort((a, b) => b[1] - a[1])[0];

      const intentScore = Math.min(100,
        Math.round(
          (invites.length * 8) +
          (comments.filter(c => c.type === 'comment').length * 4) +
          (comments.filter(c => c.type === 'note').length * 5) +
          (designs.length * 10) +
          (showcase.view_count || 0) * 2
        )
      );

      const familyEngagement = Math.min(100, Math.round(
        (invites.filter(i => i.role !== 'Interior Designer').length * 15) +
        (comments.length * 3)
      ));

      setStats({
        invites: invites.length,
        familyInvites: invites.filter(i => i.role !== 'Interior Designer').length,
        designerInvites: invites.filter(i => i.role === 'Interior Designer').length,
        comments: comments.filter(c => c.type === 'comment').length,
        notes: comments.filter(c => c.type === 'note').length,
        designs: designs.length,
        aiDesigns: designs.filter(d => d.type === 'ai_generated').length,
        views: showcase.view_count || 0,
        intentScore,
        familyEngagement,
        mostDiscussedRoom,
        mostActiveParticipant,
      });
    };
    load();
  }, [showcase.id, showcase.view_count, isDemo, workspaceId]);

  if (!stats) return (
    <div className="flex items-center justify-center py-12">
      <div className="w-5 h-5 border-2 border-muted border-t-primary rounded-full animate-spin" />
    </div>
  );

  return (
    <div className="p-4 space-y-5 overflow-y-auto h-full">
      <h3 className="font-bold text-foreground flex items-center gap-2">
        <TrendingUp className="w-4 h-4 text-primary" /> Buyer Engagement Analytics
      </h3>

      <div className="grid grid-cols-2 gap-3">
        <ScoreCard label="Buyer Intent Score" value={stats.intentScore} color="blue" icon={<Star className="w-4 h-4" />} />
        <ScoreCard label="Family Engagement" value={stats.familyEngagement} color="emerald" icon={<Users className="w-4 h-4" />} />
      </div>

      {stats.mostDiscussedRoom && (
        <div className="flex items-center gap-3 px-4 py-3 bg-primary/10 border border-primary/20 rounded-2xl">
          <Home className="w-5 h-5 text-primary shrink-0" />
          <div>
            <p className="text-xs text-muted-foreground">Most Discussed Room</p>
            <p className="text-sm font-bold text-foreground">{ROOM_LABELS[stats.mostDiscussedRoom[0]] || stats.mostDiscussedRoom[0]}</p>
            <p className="text-xs text-muted-foreground">{stats.mostDiscussedRoom[1]} comments</p>
          </div>
        </div>
      )}
      {stats.mostActiveParticipant && (
        <div className="flex items-center gap-3 px-4 py-3 bg-amber-500/10 border border-amber-500/20 rounded-2xl">
          <Star className="w-5 h-5 text-amber-400 shrink-0" />
          <div>
            <p className="text-xs text-muted-foreground">Most Active Participant</p>
            <p className="text-sm font-bold text-foreground">{stats.mostActiveParticipant[0]}</p>
            <p className="text-xs text-muted-foreground">{stats.mostActiveParticipant[1]} contributions</p>
          </div>
        </div>
      )}

      <div className="grid grid-cols-2 gap-2">
        {[
          { label: 'Participants Invited', value: stats.invites, icon: Users },
          { label: 'Family Members', value: stats.familyInvites, icon: UsersRound },
          { label: 'Comments', value: stats.comments, icon: MessageCircle },
          { label: 'Notes', value: stats.notes, icon: Pin },
          { label: 'Design Ideas', value: stats.designs, icon: Palette },
          { label: 'AI Generations', value: stats.aiDesigns, icon: Sparkles },
          { label: 'Total Views', value: stats.views, icon: Eye },
          { label: 'Designers', value: stats.designerInvites, icon: Paintbrush },
        ].map(s => (
          <div key={s.label} className="bg-secondary border border-border/50 rounded-xl px-3 py-2.5">
            <div className="flex items-center gap-2">
              <s.icon className="w-4 h-4 text-muted-foreground shrink-0" />
              <div>
                <p className="text-lg font-bold text-foreground leading-none">{s.value}</p>
                <p className="text-xs text-muted-foreground leading-tight">{s.label}</p>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function ScoreCard({ label, value, color, icon }) {
  const colors = {
    blue: 'from-blue-500/20 to-blue-500/5 border-blue-500/30 text-blue-400',
    emerald: 'from-emerald-500/20 to-emerald-500/5 border-emerald-500/30 text-emerald-400',
  };
  return (
    <div className={`bg-gradient-to-br ${colors[color]} border rounded-2xl p-4`}>
      <div className={`flex items-center gap-1.5 mb-2 ${colors[color]}`}>
        {icon}
        <span className="text-xs font-semibold">{label}</span>
      </div>
      <div className="flex items-end gap-1">
        <span className="text-3xl font-bold text-foreground">{value}</span>
        <span className="text-sm text-muted-foreground mb-1">/100</span>
      </div>
      <div className="mt-2 h-1.5 bg-black/20 rounded-full overflow-hidden">
        <div className={`h-full rounded-full ${color === 'blue' ? 'bg-blue-400' : 'bg-emerald-400'} transition-all`} style={{ width: `${value}%` }} />
      </div>
    </div>
  );
}
