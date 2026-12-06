import { MapPin, MessageSquare } from 'lucide-react';

export default function OpenWorkspaceButton({ href, className = '' }) {
  if (!href) return null;

  return (
    <a
      href={href}
      target="_blank"
      rel="noreferrer"
      className={`shrink-0 flex items-center justify-center gap-2 px-3 py-2 rounded-xl text-xs font-bold text-white transition-all hover:opacity-90 active:scale-[0.98] ${className}`}
      style={{
        background: 'linear-gradient(135deg, #1A1A2E 0%, #2A2A3C 100%)',
        boxShadow: '0 4px 20px rgba(255,61,139,0.35)',
      }}
      title="Open map workspace with pins and family discussions"
    >
      <MapPin className="w-3.5 h-3.5" />
      <MessageSquare className="w-3.5 h-3.5" />
      Open Workspace
    </a>
  );
}
