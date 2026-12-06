import { Link } from 'react-router-dom';
import { recordInteraction } from '@/lib/trafficTracking';

const btnClass =
  'inline-flex items-center justify-center px-6 py-3 font-semibold rounded-full text-sm bg-primary text-white hover:bg-primary/90 transition-all whitespace-nowrap shadow-sm';

export default function CreateWorkspaceButton({ href, onBeforeNavigate, className, label = 'Create Workspace' }) {
  return (
    <Link
      to={href}
      onClick={() => {
        recordInteraction('Create Workspace');
        onBeforeNavigate?.();
      }}
      className={className || btnClass}
    >
      {label}
    </Link>
  );
}