import { Sparkles } from 'lucide-react';
import OpenWorkspaceButton from './OpenWorkspaceButton';

export default function AISummaryBar({ workspaceUrl, subtitle }) {
  return (
    <div className="flex items-start justify-between gap-3">
      <div className="flex items-center gap-2 min-w-0">
        <Sparkles className="w-4 h-4 text-primary shrink-0" />
        <div className="min-w-0">
          <h3 className="text-sm font-bold text-white">AI Summary</h3>
          {subtitle && (
            <p className="text-xs text-slate-400 truncate mt-0.5">{subtitle}</p>
          )}
        </div>
      </div>
      <OpenWorkspaceButton href={workspaceUrl} />
    </div>
  );
}
