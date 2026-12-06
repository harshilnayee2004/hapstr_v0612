import { listClassicWorkspaceComments } from '@/lib/classicWorkspaceApi';
import { getDemoCommentsForShowcase } from '@/data/demoBuyerIntelligence';

/** @deprecated Use listClassicWorkspaceComments from classicWorkspaceApi instead. */
export async function loadClassicWorkspaceComments(showcase) {
  if (!showcase?.id) return [];
  if (showcase.id.startsWith('demo-showcase')) {
    return getDemoCommentsForShowcase(showcase.id);
  }
  const { comments } = await listClassicWorkspaceComments({
    showcase_id: showcase.id,
    sort: 'created_date',
    limit: 200,
  });
  return comments ?? [];
}

export const ROLE_PIN_STYLES = {
  Wife: { border: 'border-pink-400', bg: 'bg-pink-50', text: 'text-pink-700', pin: '#ec4899' },
  Husband: { border: 'border-blue-400', bg: 'bg-blue-50', text: 'text-blue-700', pin: '#3b82f6' },
  Contractor: { border: 'border-emerald-400', bg: 'bg-emerald-50', text: 'text-emerald-700', pin: '#22c55e' },
  Realtor: { border: 'border-violet-400', bg: 'bg-violet-50', text: 'text-violet-700', pin: '#8b5cf6' },
};

export function pinStyleForComment(comment) {
  const role = comment?.author_role;
  if (role && ROLE_PIN_STYLES[role]) return ROLE_PIN_STYLES[role];
  return { border: 'border-primary/40', bg: 'bg-primary/5', text: 'text-primary', pin: '#1A1A2E' };
}
