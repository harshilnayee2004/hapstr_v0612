import { Copy, Mail, MessageCircle, Share2, Loader2 } from 'lucide-react';
import { INVITE_SHARE_CHANNELS } from '@/lib/inviteShare';

const channels = [...INVITE_SHARE_CHANNELS.filter((c) => ['mail', 'imessage', 'whatsapp', 'instagram', 'copy'].includes(c.id)), { id: 'more', label: 'More apps' }];
const icons = { mail: Mail, imessage: MessageCircle, whatsapp: MessageCircle, instagram: MessageCircle, copy: Copy, more: Share2 };

export default function OpenHouseInviteChannels({ disabled, sharing, onShare }) {
  return (
    <div className="space-y-2">
      <p className="text-xs text-muted-foreground">Or share via email or a messaging app</p>
      <div className="grid grid-cols-3 gap-2">
        {channels.map((channel) => {
          const Icon = sharing === channel.id ? Loader2 : icons[channel.id];
          return (
            <button key={channel.id} type="button" disabled={disabled}
              onClick={() => onShare(channel.id)}
              className="inline-flex flex-col items-center justify-center gap-1.5 rounded-xl border border-border bg-secondary px-2 py-3 text-xs text-secondary-foreground disabled:opacity-50">
              <Icon className={sharing === channel.id ? 'h-4 w-4 animate-spin' : 'h-4 w-4'} />
              {channel.label}
            </button>
          );
        })}
      </div>
      <p className="text-xs text-muted-foreground">Instagram copies the invitation to paste into a message. More apps uses your device’s share menu when available.</p>
    </div>
  );
}