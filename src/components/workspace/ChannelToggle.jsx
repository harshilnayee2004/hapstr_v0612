import { Lock, Users, MessageSquare } from 'lucide-react';

const CHANNELS = [
  { id: 'private', label: 'Private', icon: Lock, hint: 'Your own notes — no one else can see these.' },
  { id: 'family', label: 'Family', icon: Users, hint: 'Invited network — hidden from the realtor.' },
  { id: 'realtor', label: 'Realtor', icon: MessageSquare, hint: 'Direct dialogue with the listing agent.' },
];

/**
 * Channel segmented control for the Discuss tab.
 * UI-only for now: which conversation layer is active on the 3D map.
 * Backend filtering (realtor sees only `realtor` channel) comes in a later build.
 */
export default function ChannelToggle({ value, onChange }) {
  const active = CHANNELS.find((c) => c.id === value) || CHANNELS[1];

  return (
    <div className="px-3 pt-3 pb-2.5 border-b border-border/40 bg-card shrink-0">
      <div className="flex items-center gap-1 p-1 rounded-xl bg-secondary/70">
        {CHANNELS.map((ch) => {
          const Icon = ch.icon;
          const isActive = value === ch.id;
          return (
            <button
              key={ch.id}
              type="button"
              onClick={() => onChange(ch.id)}
              className={`flex-1 flex items-center justify-center gap-1.5 py-1.5 rounded-lg text-[11px] font-semibold transition-all ${
                isActive
                  ? 'bg-primary text-white shadow-sm'
                  : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {ch.label}
            </button>
          );
        })}
      </div>
      <p className="text-[10px] text-muted-foreground mt-1.5 px-0.5 leading-snug">
        {active.hint}
      </p>
    </div>
  );
}