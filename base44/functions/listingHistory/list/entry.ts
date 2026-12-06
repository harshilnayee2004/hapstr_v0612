import { createClientFromRequest } from 'npm:@base44/sdk@0.8.44';

const PLATFORM_ADMIN_EMAIL = 'hapstrca@gmail.com';
const PLATFORM_ADMIN_EMAILS = [
  PLATFORM_ADMIN_EMAIL,
  'harshilnayee2004@gmail.com',
].map((e) => e.toLowerCase());

function normalizeEmail(email?: string | null): string {
  return String(email || '').trim().toLowerCase();
}

async function isAdminCaller(user: { email?: string; role?: string }, svc: any): Promise<boolean> {
  const email = normalizeEmail(user.email);
  if (PLATFORM_ADMIN_EMAILS.includes(email) || user.role === 'admin') return true;
  try {
    const rows = await svc.entities.AdminTeamMember.filter({ email }, '-created_date', 10).catch(() => []);
    const member = (Array.isArray(rows) ? rows : []).find(
      (m: { status?: string }) => m.status === 'active' || m.status === 'invited',
    );
    return Boolean(member);
  } catch {
    return false;
  }
}

/**
 * List ListingURLHistory records.
 *
 * - Realtor calling for themselves: returns their own history (RLS-enforced).
 * - Admin passing { realtor_id: "<id>" }: returns that realtor's history.
 * - Admin passing { realtor_id: "all" }: returns every realtor's history.
 * - include_archived: true keeps archived/orphaned rows (default hides archived).
 */
export default async function (req: Request): Promise<Response> {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

    const body = await req.json().catch(() => ({}));
    const target = body.realtor_id ? String(body.realtor_id) : '';
    const includeArchived = body.include_archived === true;

    const filterRows = (rows: any[]) =>
      includeArchived ? rows : rows.filter((r) => r.status !== 'archived');

    const svc = base44.asServiceRole;
    const admin = await isAdminCaller(user, svc);

    // Admin querying a specific realtor or all
    if (target && admin) {
      const rows =
        target === 'all'
          ? await svc.entities.ListingURLHistory.list('-created_date', 500).catch(() => [])
          : await svc.entities.ListingURLHistory.filter(
              { realtor_id: target },
              '-created_date',
              500,
            ).catch(() => []);
      return Response.json({ rows: filterRows(Array.isArray(rows) ? rows : []) });
    }

    // Non-admin may only request their own
    if (target && target !== user.id && target !== 'all') {
      return Response.json({ error: 'Forbidden' }, { status: 403 });
    }
    if (target === 'all' && !admin) {
      return Response.json({ error: 'Forbidden' }, { status: 403 });
    }

    const rows = await base44.entities.ListingURLHistory.filter(
      { realtor_id: user.id },
      '-created_date',
      500,
    ).catch(() => []);
    return Response.json({ rows: filterRows(Array.isArray(rows) ? rows : []) });
  } catch (error) {
    return Response.json(
      { error: error?.message || 'list failed' },
      { status: 500 },
    );
  }
}
