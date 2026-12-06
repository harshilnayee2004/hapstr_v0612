import { base44 } from '@/api/base44Client';
import { getDemoCommentsForShowcase } from '@/data/demoBuyerIntelligence';

export function isDemoShowcaseId(showcaseId) {
  return typeof showcaseId === 'string' && showcaseId.startsWith('demo-showcase');
}

/** @returns {Promise<{ comments: object[], access: object }>} */
export async function listClassicWorkspaceComments({
  showcase_id,
  classicworkspace_id,
  attachment,
  limit,
  sort,
} = {}) {
  if (isDemoShowcaseId(showcase_id)) {
    let comments = getDemoCommentsForShowcase(showcase_id);
    if (classicworkspace_id) {
      comments = comments.filter((c) => !c.classicworkspace_id || c.classicworkspace_id === classicworkspace_id);
    }
    if (attachment) {
      comments = comments.filter((c) => c.attachment === attachment);
    }
    return {
      comments,
      access: {
        canParticipate: true,
        canReadAnalytics: false,
        classicworkspaceId: classicworkspace_id || null,
        isListingOwner: false,
        role: 'root',
      },
    };
  }

  const res = await base44.functions.invoke('classicworkspace/listComments', {
    showcase_id,
    ...(classicworkspace_id ? { classicworkspace_id } : {}),
    ...(attachment ? { attachment } : {}),
    ...(limit != null ? { limit } : {}),
    ...(sort ? { sort } : {}),
  });
  return res.data;
}

/** @returns {Promise<{ comment: object, access: object }>} */
export async function createClassicWorkspaceComment(payload) {
  if (isDemoShowcaseId(payload?.showcase_id)) {
    return {
      comment: { id: `demo-comment-${Date.now()}`, ...payload, created_date: new Date().toISOString() },
      access: { canParticipate: true, canReadAnalytics: false, classicworkspaceId: null, isListingOwner: false, role: 'root' },
    };
  }

  const res = await base44.functions.invoke('classicworkspace/createComment', payload);
  return res.data;
}

/** @returns {Promise<{ classicworkspace_id: string, showcase_id: string, access: object }>} */
export async function acceptClassicWorkspaceInvite(invite_token) {
  const res = await base44.functions.invoke('classicworkspace/acceptInvite', { invite_token });
  return res.data;
}

/** Root buyer's BuyerLead.id — the classic workspace key for this household on a showcase. */
export function resolveLeadClassicWorkspaceId(lead) {
  if (!lead) return null;
  return lead.classicworkspace_id || lead.id || null;
}
