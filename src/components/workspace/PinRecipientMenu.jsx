import { UserPlus, Users, MessageSquare, MapPin } from 'lucide-react';
import {
  buildAllRecipient,
  buildGeneralRecipient,
  buildInviteRecipient,
  buildRealtorRecipient,
  shouldShowRealtorRecipient,
} from '@/lib/workspaceRecipients';

function RecipientOption({ recipient, onSelect }) {
  return (
    <button
      type="button"
      onClick={() => onSelect(recipient)}
      className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-left hover:bg-secondary/70 transition-colors"
    >
      <div className="w-8 h-8 rounded-full bg-primary/10 border border-primary/20 flex items-center justify-center shrink-0 overflow-hidden">
        {recipient.type === 'all' ? (
          <Users className="w-4 h-4 text-primary" />
        ) : recipient.type === 'general' ? (
          <MessageSquare className="w-4 h-4 text-primary" />
        ) : recipient.photo ? (
          <img
            src={recipient.photo}
            alt={recipient.label}
            className="w-full h-full object-cover"
            onError={(e) => { e.currentTarget.style.display = 'none'; }}
          />
        ) : (
          <span className="text-xs font-bold text-primary">
            {(recipient.mention || recipient.label || '?').replace('@', '').slice(0, 2).toUpperCase()}
          </span>
        )}
      </div>
      <div className="min-w-0 flex-1">
        <p className="text-sm font-semibold text-foreground truncate">
          {recipient.type === 'general' ? recipient.label : recipient.mention}
        </p>
        <p className="text-xs text-muted-foreground truncate">{recipient.role}</p>
      </div>
    </button>
  );
}

export default function PinRecipientMenu({
  invites = [],
  showcase,
  onSelect,
  onInvite,
  onClose,
}) {
  const hasInvites = invites.length > 0;
  const inviteRecipients = invites.map(buildInviteRecipient);
  const realtorRecipient = shouldShowRealtorRecipient(showcase)
    ? buildRealtorRecipient(showcase)
    : null;

  return (
    <div className="absolute right-0 bottom-full mb-2 w-[min(100vw-2rem,20rem)] rounded-2xl border border-border/60 bg-card shadow-2xl overflow-hidden z-50">
      <div className="px-4 py-3 border-b border-border/50 bg-secondary/20">
        <p className="text-sm font-semibold text-foreground flex items-center gap-2">
          <MapPin className="w-4 h-4 text-primary shrink-0" />
          Who is this pin for?
        </p>
        <p className="text-xs text-muted-foreground mt-0.5">
          {hasInvites
            ? 'Choose a recipient or keep it as a general note.'
            : 'Invite someone to collaborate, or save as a general note.'}
        </p>
      </div>

      <div className="p-2 max-h-64 overflow-y-auto">
        {!hasInvites && !realtorRecipient && (
          <div className="px-3 py-4 text-center">
            <Users className="w-8 h-8 mx-auto mb-2 text-muted-foreground/40" />
            <p className="text-sm text-muted-foreground">No one invited yet</p>
            <p className="text-xs text-muted-foreground/70 mt-1">
              Invite family or your agent to tag them on map pins.
            </p>
            <button
              type="button"
              onClick={() => {
                onClose?.();
                onInvite?.();
              }}
              className="mt-3 inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold bg-primary text-white hover:bg-primary/90 transition-colors"
            >
              <UserPlus className="w-3.5 h-3.5" />
              Invite someone
            </button>
          </div>
        )}
        {!hasInvites && realtorRecipient && (
          <div className="px-3 pt-1 pb-2">
            <p className="text-xs text-muted-foreground">
              Tag your seller agent or invite family to collaborate on this pin.
            </p>
            <button
              type="button"
              onClick={() => {
                onClose?.();
                onInvite?.();
              }}
              className="mt-2 inline-flex items-center gap-1.5 text-xs font-semibold text-primary hover:underline"
            >
              <UserPlus className="w-3.5 h-3.5" />
              Invite someone
            </button>
          </div>
        )}
        {inviteRecipients.map(recipient => (
          <RecipientOption key={recipient.id} recipient={recipient} onSelect={onSelect} />
        ))}
        {realtorRecipient && (
          <RecipientOption
            recipient={realtorRecipient}
            onSelect={onSelect}
          />
        )}
        {hasInvites && (
          <RecipientOption recipient={buildAllRecipient()} onSelect={onSelect} />
        )}
      </div>

      <div className="p-2 border-t border-border/50 bg-secondary/10">
        <RecipientOption recipient={buildGeneralRecipient()} onSelect={onSelect} />
      </div>
    </div>
  );
}