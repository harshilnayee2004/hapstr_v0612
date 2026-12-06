import { useState, useEffect } from 'react';
import { base44 } from '@/api/base44Client';
import { Users, UserPlus, Palette, Crown } from 'lucide-react';

const AVATAR_COLORS = ['bg-blue-500', 'bg-purple-500', 'bg-emerald-500', 'bg-orange-500', 'bg-pink-500', 'bg-cyan-500'];
function avatarColor(name) {
  let h = 0;
  for (let i = 0; i < (name || '').length; i++) h += name.charCodeAt(i);
  return AVATAR_COLORS[h % AVATAR_COLORS.length];
}
function initials(name) {
  if (!name) return '?';
  return name.split(' ').map(w => w[0]).join('').toUpperCase().slice(0, 2);
}

export default function ParticipantsBar({ showcase, onInvite, onInviteDesigner }) {
  const [invites, setInvites] = useState([]);

  useEffect(() => {
    base44.entities.ClassicWorkspaceInvite.filter({ showcase_id: showcase.id }, '-created_date', 50)
      .then(setInvites).catch(() => {});
  }, [showcase.id]);

  const designers = invites.filter(i => i.role === 'Interior Designer');
  const family = invites.filter(i => i.role !== 'Interior Designer');

  return (
    <div className="flex items-center gap-3 px-4 py-2 bg-card/80 border-b border-border/50 overflow-x-auto scrollbar-none">
      {/* Host */}
      <div className="flex items-center gap-1.5 shrink-0">
        <div className="relative">
          <div className="w-7 h-7 rounded-full bg-primary flex items-center justify-center text-xs font-bold text-white">
            {initials('You')}
          </div>
          <Crown className="w-3 h-3 text-amber-400 absolute -top-1 -right-1" />
        </div>
        <span className="text-xs text-muted-foreground">You</span>
      </div>

      {/* Accepted participants */}
      {invites.map(inv => (
        <div key={inv.id} className="flex items-center gap-1.5 shrink-0">
          <div className="relative">
            <div className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold text-white ${avatarColor(inv.invitee_name || inv.invitee_email)}`}>
              {initials(inv.invitee_name || inv.invitee_email)}
            </div>
            {inv.role === 'Interior Designer' && (
              <Palette className="w-3 h-3 text-purple-400 absolute -top-1 -right-1" />
            )}
            {inv.status === 'pending' && (
              <div className="w-2 h-2 rounded-full bg-amber-400 absolute -bottom-0.5 -right-0.5 border border-card" />
            )}
          </div>
          <div className="hidden sm:block">
            <p className="text-xs font-medium text-foreground leading-none">{inv.invitee_name || inv.invitee_email.split('@')[0]}</p>
            <p className="text-xs text-muted-foreground leading-none">{inv.role}</p>
          </div>
        </div>
      ))}


    </div>
  );
}