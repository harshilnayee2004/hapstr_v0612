/**
 * Scroll reveal: fade + 8px rise when the block enters the viewport (once).
 * 240ms ease-out, staggered 50ms by index. Reduced motion → 120ms fade, no movement.
 */
import { motion, useReducedMotion } from 'framer-motion';
import { EASE_OUT } from './chartTheme';

export default function Reveal({ i = 0, stagger = 50, className = '', children, ...rest }) {
  const reduce = useReducedMotion();
  return (
    <motion.div
      className={className}
      initial={reduce ? { opacity: 0 } : { opacity: 0, y: 8 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.15 }}
      transition={reduce
        ? { duration: 0.12, ease: 'linear' }
        : { duration: 0.24, ease: EASE_OUT, delay: (Math.min(i, 6) * stagger) / 1000 }}
      {...rest}
    >
      {children}
    </motion.div>
  );
}
