import { Star } from 'lucide-react';

const AVATARS = [
  { bg: '#1A1A2E', label: 'A' },
  { bg: '#6b3fa0', label: 'J' },
  { bg: '#059669', label: 'M' },
  { bg: '#D97706', label: 'S' },
];

export default function FreeStartSocialProof() {
  return (
    <div className="mt-7 flex items-center gap-4">
      <div className="flex -space-x-3">
        {AVATARS.map((a) => (
          <div
            key={a.label}
            className="w-9 h-9 rounded-full flex items-center justify-center text-white text-xs font-bold ring-2 ring-white"
            style={{ background: a.bg }}
            aria-hidden
          >
            {a.label}
          </div>
        ))}
      </div>
      <div>
        <div className="flex gap-0.5">
          {Array.from({ length: 5 }).map((_, i) => (
            <Star key={i} className="w-4 h-4" style={{ color: '#facc15', fill: '#facc15' }} />
          ))}
        </div>
        <p className="text-xs mt-0.5 font-medium" style={{ color: '#6b7280' }}>
          Loved by 500+ realtors
        </p>
      </div>
    </div>
  );
}