export default function PartnerLogoMark({ partner, className = '' }) {
  const { name, tagline, accent, variant } = partner;
  const initials = name.split(/\s|&/).filter(Boolean).slice(0, 2).map((w) => w[0]).join('');

  const MARKS = {
    tower: (
      <g>
        <rect x="14" y="18" width="20" height="26" rx="2" fill={accent} opacity="0.15" />
        <rect x="18" y="10" width="12" height="34" rx="1.5" fill={accent} />
        <rect x="21" y="16" width="2" height="2" fill="white" opacity="0.9" />
        <rect x="25" y="16" width="2" height="2" fill="white" opacity="0.9" />
        <rect x="21" y="22" width="2" height="2" fill="white" opacity="0.9" />
        <rect x="25" y="22" width="2" height="2" fill="white" opacity="0.9" />
      </g>
    ),
    crest: (
      <g>
        <path d="M24 8 L34 14 V24 C34 30 24 36 24 36 C24 36 14 30 14 24 V14 Z" fill={accent} />
        <path d="M24 14 L28 17 V22 C28 25 24 28 24 28 C24 28 20 25 20 22 V17 Z" fill="white" opacity="0.85" />
      </g>
    ),
    roof: (
      <g>
        <path d="M10 28 L24 12 L38 28 Z" fill={accent} />
        <rect x="16" y="28" width="16" height="14" fill={accent} opacity="0.75" />
        <rect x="22" y="32" width="4" height="10" fill="white" opacity="0.8" />
      </g>
    ),
    monogram: (
      <g>
        <circle cx="24" cy="24" r="16" fill={accent} />
        <text x="24" y="29" textAnchor="middle" fill="white" fontSize="12" fontWeight="700" fontFamily="Georgia, serif">{initials}</text>
      </g>
    ),
    columns: (
      <g>
        <rect x="14" y="16" width="5" height="24" rx="1" fill={accent} />
        <rect x="21.5" y="16" width="5" height="24" rx="1" fill={accent} opacity="0.75" />
        <rect x="29" y="16" width="5" height="24" rx="1" fill={accent} opacity="0.55" />
        <rect x="12" y="40" width="24" height="3" rx="1" fill={accent} />
      </g>
    ),
    leaf: (
      <g>
        <path d="M24 10 C14 18 14 32 24 38 C34 32 34 18 24 10 Z" fill={accent} />
        <path d="M24 16 V34" stroke="white" strokeWidth="2" strokeLinecap="round" opacity="0.8" />
      </g>
    ),
    globe: (
      <g>
        <circle cx="24" cy="24" r="15" fill="none" stroke={accent} strokeWidth="3" />
        <ellipse cx="24" cy="24" rx="7" ry="15" fill="none" stroke={accent} strokeWidth="2" />
        <line x1="9" y1="24" x2="39" y2="24" stroke={accent} strokeWidth="2" />
      </g>
    ),
    diamond: (
      <g>
        <path d="M24 10 L36 24 L24 38 L12 24 Z" fill={accent} />
        <path d="M24 16 L30 24 L24 32 L18 24 Z" fill="white" opacity="0.35" />
      </g>
    ),
    arch: (
      <g>
        <path d="M12 40 V26 C12 18 17 12 24 12 C31 12 36 18 36 26 V40" fill="none" stroke={accent} strokeWidth="4" strokeLinecap="round" />
        <rect x="20" y="30" width="8" height="10" fill={accent} />
      </g>
    ),
    compass: (
      <g>
        <circle cx="24" cy="24" r="14" fill={accent} opacity="0.12" />
        <polygon points="24,10 28,24 24,38 20,24" fill={accent} />
        <polygon points="24,14 26,24 24,34 22,24" fill="white" opacity="0.7" />
      </g>
    ),
    wave: (
      <g>
        <path d="M8 28 C14 22 18 22 24 28 C30 34 34 34 40 28" fill="none" stroke={accent} strokeWidth="4" strokeLinecap="round" />
        <path d="M8 34 C14 28 18 28 24 34 C30 40 34 40 40 34" fill="none" stroke={accent} strokeWidth="3" strokeLinecap="round" opacity="0.5" />
      </g>
    ),
    block: (
      <g>
        <rect x="12" y="14" width="24" height="24" rx="3" fill={accent} />
        <rect x="16" y="18" width="7" height="7" fill="white" opacity="0.25" />
        <rect x="25" y="18" width="7" height="7" fill="white" opacity="0.25" />
        <rect x="16" y="27" width="16" height="7" fill="white" opacity="0.25" />
      </g>
    ),
    stack: (
      <g>
        <rect x="14" y="12" width="20" height="8" rx="2" fill={accent} />
        <rect x="14" y="22" width="20" height="8" rx="2" fill={accent} opacity="0.75" />
        <rect x="14" y="32" width="20" height="8" rx="2" fill={accent} opacity="0.5" />
      </g>
    ),
    peak: (
      <g>
        <path d="M8 38 L20 14 L28 26 L40 38 Z" fill={accent} />
        <path d="M28 26 L34 38 H22 Z" fill="white" opacity="0.2" />
      </g>
    ),
    tree: (
      <g>
        <circle cx="24" cy="18" r="10" fill={accent} />
        <rect x="22" y="26" width="4" height="12" fill="#78716c" />
      </g>
    ),
    key: (
      <g>
        <circle cx="20" cy="22" r="8" fill="none" stroke={accent} strokeWidth="3" />
        <rect x="26" y="21" width="12" height="3" rx="1" fill={accent} />
        <rect x="34" y="18" width="3" height="3" fill={accent} />
        <rect x="34" y="24" width="3" height="3" fill={accent} />
      </g>
    ),
    horizon: (
      <g>
        <circle cx="24" cy="24" r="10" fill={accent} opacity="0.2" />
        <path d="M8 30 H40" stroke={accent} strokeWidth="3" strokeLinecap="round" />
        <path d="M14 30 V22 M24 30 V16 M34 30 V24" stroke={accent} strokeWidth="3" strokeLinecap="round" />
      </g>
    ),
    shield: (
      <g>
        <path d="M24 8 L36 14 V24 C36 31 24 38 24 38 C24 38 12 31 12 24 V14 Z" fill={accent} opacity="0.15" stroke={accent} strokeWidth="2.5" />
      </g>
    ),
    bridge: (
      <g>
        <path d="M8 30 H40" stroke={accent} strokeWidth="3" strokeLinecap="round" />
        <path d="M14 30 V22 C14 18 18 16 24 16 C30 16 34 18 34 22 V30" fill="none" stroke={accent} strokeWidth="3" />
      </g>
    ),
    grid: (
      <g>
        <rect x="12" y="12" width="10" height="10" rx="1" fill={accent} />
        <rect x="26" y="12" width="10" height="10" rx="1" fill={accent} opacity="0.65" />
        <rect x="12" y="26" width="10" height="10" rx="1" fill={accent} opacity="0.65" />
        <rect x="26" y="26" width="10" height="10" rx="1" fill={accent} opacity="0.35" />
      </g>
    ),
    gate: (
      <g>
        <rect x="14" y="14" width="8" height="26" fill={accent} />
        <rect x="26" y="14" width="8" height="26" fill={accent} opacity="0.7" />
        <path d="M14 18 H34" stroke="white" strokeWidth="2" opacity="0.5" />
        <path d="M14 24 H34" stroke="white" strokeWidth="2" opacity="0.5" />
      </g>
    ),
    frame: (
      <g>
        <rect x="12" y="14" width="24" height="22" rx="2" fill="none" stroke={accent} strokeWidth="3" />
        <rect x="17" y="19" width="14" height="12" fill={accent} opacity="0.25" />
      </g>
    ),
    park: (
      <g>
        <rect x="10" y="30" width="28" height="8" rx="2" fill={accent} opacity="0.2" />
        <circle cx="18" cy="24" r="6" fill={accent} />
        <circle cx="30" cy="22" r="8" fill={accent} opacity="0.75" />
      </g>
    ),
  };

  const mark = MARKS[variant] || MARKS.monogram;

  return (
    <div className={`flex items-center gap-3 shrink-0 select-none ${className}`} aria-hidden="true">
      <svg width="48" height="48" viewBox="0 0 48 48" className="shrink-0">
        {mark}
      </svg>
      <div className="leading-tight">
        <p className="text-sm font-bold tracking-tight whitespace-nowrap" style={{ color: '#4a4a6a' }}>{name}</p>
        <p className="text-[10px] font-semibold uppercase tracking-widest whitespace-nowrap" style={{ color: '#9ca3af' }}>{tagline}</p>
      </div>
    </div>
  );
}
