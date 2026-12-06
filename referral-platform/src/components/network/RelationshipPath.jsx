import { cn } from '@/lib/utils';
import { ArrowRight } from 'lucide-react';

export function RelationshipPath({ path = [], className }) {
  if (!path?.length) return null;

  return (
    <div className={cn('flex flex-wrap items-center gap-1.5', className)}>
      {path.map((node, i) => (
        <div key={`${node.agent_id || node.name}-${i}`} className="flex items-center gap-1.5">
          <span
            className={cn(
              'inline-flex items-center px-2.5 py-1 rounded-full text-xs font-medium',
              node.role === 'originator' && 'bg-teal/10 text-teal',
              node.role === 'connector' && 'bg-amber/10 text-amber',
              node.role === 'recipient' && 'bg-ink/10 text-ink',
              node.role === 'gap' && 'bg-ink/5 text-ink/30 border border-dashed border-ink/20'
            )}
          >
            {node.name}
          </span>
          {i < path.length - 1 && <ArrowRight className="h-3 w-3 text-ink/25 shrink-0" />}
        </div>
      ))}
    </div>
  );
}
