import { motion, useReducedMotion } from 'framer-motion';

/**
 * Shared presentation helpers for the buyer landing (/buyer-open-house).
 * Scale: 8px spacing; type 12/14/16/20/28/40/56; one family (Manrope via the page wrapper).
 * Palette: cream #FAF7F2, ink #1A1A2E, border #E4DCD2, body #5C574F (6.7:1), meta #6F6A63 (5.0:1).
 */
export const LANDING = {
  cream: '#FAF7F2',
  ink: '#1A1A2E',
  border: '#E4DCD2',
};

const PRESS =
  'transition-[transform,background-color,opacity,box-shadow] duration-200 ease-out hover:-translate-y-0.5 active:translate-y-0 active:scale-[0.98] motion-reduce:transform-none motion-reduce:transition-none outline-none focus-visible:ring-2 focus-visible:ring-offset-2';

/** Primary action: ink on cream. 48px tall. */
export const BTN_PRIMARY = `inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-[#1A1A2E] px-6 text-[16px] font-semibold text-[#FAF7F2] shadow-[0_8px_24px_-12px_rgba(26,26,46,0.6)] hover:bg-[#2A2A3C] focus-visible:ring-[#1A1A2E] focus-visible:ring-offset-[#FAF7F2] ${PRESS}`;
/** Primary action on the dark band: cream on ink. */
export const BTN_PRIMARY_INVERSE = `inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-[#FAF7F2] px-6 text-[16px] font-semibold text-[#1A1A2E] hover:bg-white focus-visible:ring-[#FAF7F2] focus-visible:ring-offset-[#1A1A2E] ${PRESS}`;
/** Quiet secondary action (text link with a 44px target). */
export const BTN_TEXT = 'inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg px-2 text-[16px] font-semibold text-[#1A1A2E] underline-offset-4 transition-colors duration-150 hover:underline outline-none focus-visible:ring-2 focus-visible:ring-[#1A1A2E]';

export function Eyebrow({ children, dark = false, className = '' }) {
  return (
    <p className={`text-[12px] font-semibold uppercase tracking-[0.16em] ${dark ? 'text-[#C8C2B8]' : 'text-[#6F6A63]'} ${className}`}>
      {children}
    </p>
  );
}

/** Section title block: eyebrow, 28/40 heading, 16 lead. */
export function SectionHeading({ eyebrow, title, lead, align = 'left', id }) {
  const center = align === 'center';
  return (
    <div className={center ? 'mx-auto max-w-2xl text-center' : 'max-w-2xl'}>
      {eyebrow ? <Eyebrow>{eyebrow}</Eyebrow> : null}
      <h2 id={id} className="mt-2 text-[28px] font-extrabold leading-[1.15] tracking-tight text-[#1A1A2E] md:text-[40px]">
        {title}
      </h2>
      {lead ? <p className="mt-4 text-[16px] leading-relaxed text-[#5C574F]">{lead}</p> : null}
    </div>
  );
}

/** Fade-up on scroll, once. With prefers-reduced-motion it renders statically. */
export function Reveal({ children, delay = 0, className = '', as = 'div' }) {
  const reduce = useReducedMotion();
  const Tag = motion[as] || motion.div;
  if (reduce) {
    const Plain = as;
    return <Plain className={className}>{children}</Plain>;
  }
  return (
    <Tag
      className={className}
      initial={{ opacity: 0, y: 16 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: '-64px' }}
      transition={{ duration: 0.5, delay, ease: [0.22, 1, 0.36, 1] }}
    >
      {children}
    </Tag>
  );
}
