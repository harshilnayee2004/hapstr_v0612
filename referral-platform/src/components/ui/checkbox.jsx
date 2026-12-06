import { forwardRef } from 'react';
import { cn } from '@/lib/utils';
import { Check } from 'lucide-react';

const Checkbox = forwardRef(({ className, checked, onCheckedChange, ...props }, ref) => (
  <button
    type="button"
    role="checkbox"
    aria-checked={checked}
    ref={ref}
    onClick={() => onCheckedChange?.(!checked)}
    className={cn(
      'flex h-5 w-5 shrink-0 items-center justify-center rounded border border-ink/20 transition-colors',
      checked && 'bg-teal border-teal text-paper',
      className
    )}
    {...props}
  >
    {checked && <Check className="h-3 w-3" />}
  </button>
));
Checkbox.displayName = 'Checkbox';
export { Checkbox };
