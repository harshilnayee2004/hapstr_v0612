import { normalizeEmail } from './automationPayload.ts';

export type ClassicWorkspaceAccess = {
  isListingOwner: boolean;
  canParticipate: boolean;
  canReadAnalytics: boolean;
  classicworkspaceId: string | null;
  role: 'owner_analytics' | 'root' | 'member' | null;
};

type Base44Client = {
  asServiceRole: {
    entities: {
      Showcase: {
        get: (id: string) => Promise<Record<string, unknown>>;
        filter: (
          query: Record<string, unknown>,
          sort?: string,
          limit?: number,
        ) => Promise<Record<string, unknown>[]>;
      };
      BuyerLead: {
        filter: (
          query: Record<string, unknown>,
          sort?: string,
          limit?: number,
        ) => Promise<Record<string, unknown>[]>;
        update: (id: string, data: Record<string, unknown>) => Promise<unknown>;
      };
      ClassicWorkspaceInvite: {
        filter: (
          query: Record<string, unknown>,
          sort?: string,
          limit?: number,
        ) => Promise<Record<string, unknown>[]>;
        update: (id: string, data: Record<string, unknown>) => Promise<unknown>;
      };
      User: {
        filter: (
          query: Record<string, unknown>,
          sort?: string,
          limit?: number,
        ) => Promise<Record<string, unknown>[]>;
      };
    };
  };
};

type AuthUser = {
  id?: string;
  email?: string;
};

export async function loadShowcase(
  svc: Base44Client['asServiceRole'],
  showcaseId: string,
) {
  try {
    return await svc.entities.Showcase.get(showcaseId);
  } catch {
    const rows = await svc.entities.Showcase.filter({ id: showcaseId }, '-created_date', 1);
    return rows[0] ?? null;
  }
}

export async function resolveInviterClassicWorkspaceId(
  svc: Base44Client['asServiceRole'],
  inviterId: string,
  showcaseId: string,
) {
  if (!inviterId || !showcaseId) return null;

  const users = await svc.entities.User.filter({ id: inviterId }, '-created_date', 1);
  const inviterEmail = normalizeEmail(users[0]?.email);
  if (!inviterEmail) return null;

  const leads = await svc.entities.BuyerLead.filter(
    { showcase_id: showcaseId, email: inviterEmail },
    '-created_date',
    1,
  );
  if (leads[0]) {
    const lead = leads[0];
    return (lead.classicworkspace_id as string) || (lead.id as string);
  }

  const invites = await svc.entities.ClassicWorkspaceInvite.filter(
    { showcase_id: showcaseId, invitee_email: inviterEmail, status: 'accepted' },
    '-created_date',
    1,
  );
  if (invites[0]?.classicworkspace_id) return invites[0].classicworkspace_id as string;

  return null;
}

export async function resolveClassicWorkspaceAccess(
  base44: Base44Client,
  user: AuthUser,
  showcaseId: string,
): Promise<ClassicWorkspaceAccess | null> {
  if (!user?.id || !showcaseId) return null;

  const svc = base44.asServiceRole;
  const showcase = await loadShowcase(svc, showcaseId);
  if (!showcase) return null;

  const isListingOwner = user.id === showcase.created_by_id;
  const email = normalizeEmail(user.email);

  if (email) {
    const acceptedInvites = await svc.entities.ClassicWorkspaceInvite.filter(
      { showcase_id: showcaseId, invitee_email: email, status: 'accepted' },
      '-created_date',
      10,
    );
    const invited = acceptedInvites.find((i) => i.classicworkspace_id);
    if (invited?.classicworkspace_id) {
      return {
        isListingOwner,
        canParticipate: true,
        canReadAnalytics: isListingOwner,
        classicworkspaceId: invited.classicworkspace_id as string,
        role: 'member',
      };
    }
  }

  if (email) {
    const leads = await svc.entities.BuyerLead.filter(
      { showcase_id: showcaseId, email },
      '-created_date',
      1,
    );
    if (leads.length > 0) {
      const lead = leads[0];
      const classicworkspaceId = (lead.classicworkspace_id as string) || (lead.id as string);
      const isRoot = !lead.classicworkspace_id || lead.classicworkspace_id === lead.id;
      return {
        isListingOwner,
        canParticipate: true,
        canReadAnalytics: isListingOwner,
        classicworkspaceId,
        role: isRoot ? 'root' : 'member',
      };
    }
  }

  if (isListingOwner) {
    return {
      isListingOwner: true,
      canParticipate: false,
      canReadAnalytics: true,
      // The listing owner (realtor) doesn't have a BuyerLead of their own, so
      // there's no buyer-scoped workspace for them. Give them a stable owner
      // workspace id so they can still drop personal notes/pins on their own
      // listing. Replies inside a buyer's thread adopt that thread's workspace
      // id at comment-write time (see createComment entry.ts).
      classicworkspaceId: `owner-${showcaseId}`,
      role: 'owner_analytics',
    };
  }

  return null;
}

export function accessSummary(access: ClassicWorkspaceAccess) {
  return {
    canParticipate: access.canParticipate,
    canReadAnalytics: access.canReadAnalytics,
    classicworkspaceId: access.classicworkspaceId,
    isListingOwner: access.isListingOwner,
    role: access.role,
  };
}