import { UserPlus, MapPin, Phone } from 'lucide-react';

const FEATURES = [
  { icon: UserPlus, title: 'Invite', description: 'Bring everyone into one shared workspace.', accent: '#FF4A8B' },
  { icon: MapPin, title: 'Pin to discuss', description: 'Tag any spot and leave a note or question.', accent: '#50E3C2' },
  { icon: Phone, title: 'Calls', description: 'Walk through together, even from different cities.', accent: '#4A90E2' },
];

export default function HeroFeatureIcons() {
  return (
    <div className="w-full grid grid-cols-1 sm:grid-cols-3 gap-3">
      {FEATURES.map(({ icon: Icon, title, description, accent }) => (
        <div
          key={title}
          className="flex flex-col gap-2 rounded-2xl px-4 py-3"
          style={{ background: '#1A1A2E', border: '1px solid #2a2a3e' }}>
          <span
            className="flex items-center justify-center rounded-xl"
            style={{ width: 36, height: 36, background: `${accent}26`, color: accent }}>
            <Icon className="w-5 h-5" strokeWidth={2.4} />
          </span>
          <p className="text-[13px] font-bold text-white leading-tight">{title}</p>
          <p className="text-[12px] leading-snug text-white/55">{description}</p>
        </div>
      ))}
    </div>
  );
}