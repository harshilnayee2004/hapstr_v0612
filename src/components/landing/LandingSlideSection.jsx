export default function LandingSlideSection({
  id,
  eyebrow,
  title,
  description,
  quote,
  children,
  bg = 'white',
  visualPosition = 'right',
  step,
  className = '',
}) {
  const backgrounds = {
    white: 'bg-white',
    cream: 'bg-[#F5F0E8]',
    'pink-soft': 'bg-[#FFF5F9]',
    'amber-soft': 'bg-[#FFFBF5]',
    'green-soft': 'bg-[#F6FBF8]',
    'purple-soft': 'bg-[#F7F5FC]',
    dark: 'bg-[#1a1a2e] text-white',
  };

  const isDark = bg === 'dark';
  const textMuted = isDark ? 'text-white/60' : 'text-gray-500';
  const textBody = isDark ? 'text-white/80' : 'text-gray-600';
  const eyebrowColor = isDark ? '#FF8CB8' : '#1A1A2E';

  const copyBlock = (
    <div className={`space-y-5 ${visualPosition === 'center' ? 'text-center max-w-2xl mx-auto' : ''}`}>
      {step && (
        <p className="text-[11px] font-bold uppercase tracking-[0.2em]" style={{ color: eyebrowColor }}>
          {step}
        </p>
      )}
      {eyebrow && (
        <p className="text-xs font-bold uppercase tracking-widest" style={{ color: eyebrowColor }}>
          {eyebrow}
        </p>
      )}
      <h2
        className={`text-3xl md:text-5xl font-light leading-tight ${isDark ? 'text-white' : ''}`}
        style={{ fontFamily: "'Lora', serif", color: isDark ? undefined : '#1a1a2e' }}
      >
        {title}
      </h2>
      {description && (
        <p className={`text-lg leading-relaxed ${textMuted}`}>{description}</p>
      )}
      {quote && (
        <blockquote
          className={`pl-4 border-l-4 text-sm italic leading-relaxed ${textBody} ${
            isDark ? 'border-pink-400/60' : 'border-[#1A1A2E] bg-black/[0.02] py-3 pr-4 rounded-r-xl'
          }`}
        >
          {quote}
        </blockquote>
      )}
    </div>
  );

  const visualBlock = children ? (
    <div className={visualPosition === 'center' ? 'w-full max-w-3xl mx-auto' : ''}>{children}</div>
  ) : null;

  if (visualPosition === 'center') {
    return (
      <section id={id} className={`py-24 md:py-32 px-6 ${backgrounds[bg] || backgrounds.white} ${className}`}>
        <div className="max-w-5xl mx-auto space-y-14">
          {copyBlock}
          {visualBlock}
        </div>
      </section>
    );
  }

  const gridReverse = visualPosition === 'left';

  return (
    <section id={id} className={`py-24 md:py-32 px-6 ${backgrounds[bg] || backgrounds.white} ${className}`}>
      <div className={`max-w-6xl mx-auto grid lg:grid-cols-2 gap-14 lg:gap-20 items-center ${gridReverse ? '' : ''}`}>
        <div className={gridReverse ? 'lg:order-2' : ''}>{copyBlock}</div>
        <div className={gridReverse ? 'lg:order-1' : ''}>{visualBlock}</div>
      </div>
    </section>
  );
}
