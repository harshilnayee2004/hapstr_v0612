import { StickyNote, UserPlus, ImagePlus, GitCompare, Sparkles } from 'lucide-react';

const PINK = '#ff0055';
const INK = '#14143b';

const ACTIONS = [
  { icon: StickyNote, title: 'Add a Note', desc: 'Add notes about what your buyers like.' },
  { icon: UserPlus, title: 'Invite Family', desc: 'Invite buyers or family to collaborate.' },
  { icon: ImagePlus, title: 'Upload a Photo', desc: 'Upload photos from open houses.' },
  { icon: GitCompare, title: 'Compare Homes', desc: 'Compare up to 3 properties side by side.' },
  { icon: Sparkles, title: 'Ask Buyer AI', desc: "Ask anything about your buyers' activity." },
];

export default function FreeStartFeatures() {
  return (
    <section className="px-6 py-20" style={{ background: '#f9f8ff' }}>
      <div className="max-w-6xl mx-auto">
        <p
          className="text-center text-xs font-bold uppercase tracking-widest mb-8"
          style={{ color: PINK }}
        >
          Try these actions...
        </p>
        <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
          {ACTIONS.map((a) => {
            const Icon = a.icon;
            return (
              <div
                key={a.title}
                className="bg-white rounded-2xl border border-gray-200 p-6 text-center shadow-sm hover:shadow-md transition-shadow"
              >
                <div
                  className="w-12 h-12 rounded-full mx-auto flex items-center justify-center mb-3"
                  style={{ background: `${PINK}14` }}
                >
                  <Icon className="w-6 h-6" style={{ color: PINK }} />
                </div>
                <p className="font-bold text-sm" style={{ color: INK }}>
                  {a.title}
                </p>
                <p className="mt-1 text-xs leading-relaxed" style={{ color: '#6b7280' }}>
                  {a.desc}
                </p>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}