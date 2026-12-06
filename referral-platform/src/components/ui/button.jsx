import { forwardRef } from 'react';
import { cn } from '@/lib/utils';

const variants = {
  default: 'bg-ink text-paper hover:bg-ink/90 shadow-sm',
  teal: 'bg-teal text-paper hover:bg-teal/90 shadow-sm',
  outline: 'border border-ink/15 bg-transparent hover:bg-ink/5 text-ink',
  ghost: 'hover:bg-ink/5 text-ink',
  amber: 'bg-amber text-paper hover:bg-amber/90',
};

const sizes = {
  default: 'h-10 px-4 py-2',
  sm: 'h-8 px-3 text-xs',
  lg: 'h-12 px-6 text-base',
  icon: 'h-9 w-9',
};

const Button = forwardRef(({ className, variant = 'default', size = 'default', ...props }, ref) => (
  <button
    ref={ref}
    className={cn(
      'inline-flex items-center justify-center rounded-lg text-sm font-medium transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal/50 disabled:pointer-events-none disabled:opacity-50',
      variants[variant] || variants.default,
      sizes[size] || sizes.default,
      className
    )}
    {...props}
  />
));

Button.displayName = 'Button';
export { Button };
