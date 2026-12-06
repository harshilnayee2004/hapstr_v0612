import { Facebook, Instagram, Link2, MessageCircle, MessageSquare, Mail, Send } from 'lucide-react';

const NAVY = '#1a1a1a';

function TikTokIcon({ size = 18, color = '#fff' }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill={color} xmlns="http://www.w3.org/2000/svg" aria-hidden>
      <path d="M16.5 3c.3 2.1 1.5 3.5 3.5 3.8v2.4c-1.3.1-2.5-.2-3.6-.8v6.1c0 3.2-2.4 5.6-5.5 5.6-3 0-5.4-2.3-5.4-5.3 0-3.1 2.6-5.6 5.8-5.2v2.5c-.4-.1-.8-.2-1.2-.1-1.2.1-2.2 1.1-2.2 2.4 0 1.3 1 2.4 2.3 2.4 1.3 0 2.4-1.1 2.4-2.5V3h3.9z" />
    </svg>
  );
}

const CHANNELS = [
  { label: 'Facebook', bg: '#1877F2', icon: 'facebook' },
  { label: 'Instagram', gradient: 'linear-gradient(45deg,#f09433,#e6683c 25%,#dc2743 50%,#cc2366 75%,#bc1888)', icon: 'instagram' },
  { label: 'TikTok', bg: '#010101', icon: 'tiktok' },
  { label: 'WhatsApp', bg: '#25D366', icon: 'whatsapp' },
  { label: 'Messages', bg: '#34C759', icon: 'messages' },
  { label: 'Email', bg: '#5b5bd6', icon: 'mail' },
  { label: 'Telegram', bg: '#229ED9', icon: 'telegram' },
  { label: 'Copy Link', bg: '#F0F0F0', icon: 'copy', light: true },
];

export default function ShareChannelIcons() {
  return (
    <div className="mt-3 flex flex-wrap items-start justify-center gap-3">
      {CHANNELS.map((ch) => {
        const bg = ch.gradient || ch.bg;
        const color = ch.light ? '#444' : '#fff';
        return (
          <div key={ch.label} className="flex flex-col items-center gap-1 w-14">
            <span
              className="w-10 h-10 rounded-full flex items-center justify-center shadow-sm transition-transform hover:scale-105"
              style={{ background: bg, color }}
            >
              {ch.icon === 'facebook' && <Facebook className="w-5 h-5" />}
              {ch.icon === 'instagram' && <Instagram className="w-5 h-5" />}
              {ch.icon === 'tiktok' && <TikTokIcon size={18} />}
              {ch.icon === 'whatsapp' && <MessageCircle className="w-5 h-5" />}
              {ch.icon === 'messages' && <MessageSquare className="w-5 h-5" />}
              {ch.icon === 'mail' && <Mail className="w-5 h-5" />}
              {ch.icon === 'telegram' && <Send className="w-5 h-5" />}
              {ch.icon === 'copy' && <Link2 className="w-5 h-5" />}
            </span>
            <span className="text-[10px] font-medium leading-tight text-center" style={{ color: NAVY }}>
              {ch.label}
            </span>
          </div>
        );
      })}
    </div>
  );
}