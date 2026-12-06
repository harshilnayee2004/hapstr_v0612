import { createClientFromRequest } from 'npm:@base44/sdk@0.8.31';
import {
  isPlatformAdmin,
  normalizeEmail,
  PLATFORM_ADMIN_EMAIL,
  requireTeamAccess,
} from './adminAuth.ts';

function showcaseOwnerId(showcase: Record<string, unknown>) {
  return (showcase.created_by_id || showcase.created_by || null) as string | null;
}

function uniqueLeadsByEmail(leads: Record<string, unknown>[]) {
  const byEmail = new Map<string, Record<string, unknown>>();
  for (const lead of leads) {
    const key = normalizeEmail(lead.email || lead.id);
    if (!key) continue;
    const existing = byEmail.get(key);
    if (!existing || (Number(lead.buyer_intent_score) || 0) > (Number(existing.buyer_intent_score) || 0)) {
      byEmail.set(key, lead);
    }
  }
  return [...byEmail.values()];
}

export default async function(req: Request): Promise<Response> {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

    const svc = base44.asServiceRole;
    // Owner + active AdminTeamMember (same as other admin APIs) — not owner-email-only.
    await requireTeamAccess(user, svc);
    const body = await req.json().catch(() => ({}));
    const since = body?.since;
    if (since !== undefined && (typeof since !== 'string' || !Number.isFinite(Date.parse(since)))) {
      return Response.json({ error: 'Invalid start date' }, { status: 400 });
    }

    const loadRows = async (entity) => {
      if (!since) return entity.list('-created_date', 500).catch(() => []);
      const rows = [];
      const pageSize = 500;
      for (let offset = 0; ; offset += pageSize) {
        const page = await entity.list('-created_date', pageSize, offset);
        rows.push(...page);
        if (page.length < pageSize) return rows;
      }
    };
    const [users, leads, showcases] = await Promise.all([
      loadRows(svc.entities.User),
      loadRows(svc.entities.BuyerLead),
      loadRows(svc.entities.Showcase),
    ]);

    const realtorOwnerIds = new Set(
      (showcases || []).map(showcaseOwnerId).filter(Boolean).map(String),
    );

    const byEmail = new Map<string, Record<string, unknown>>();
    const upsert = (row: Record<string, unknown>) => {
      const email = normalizeEmail(row.email);
      if (!email) return;
      const existing = byEmail.get(email);
      if (!existing) {
        byEmail.set(email, row);
        return;
      }
      const rank = (r: Record<string, unknown>) =>
        (r.role === 'admin' ? 3 : r.role === 'realtor' ? 2 : 1);
      if (rank(row) > rank(existing)) {
        byEmail.set(email, { ...existing, ...row, role: row.role });
        return;
      }
      byEmail.set(email, {
        ...existing,
        ...row,
        role: existing.role,
        workspaceCount: Math.max(Number(existing.workspaceCount) || 0, Number(row.workspaceCount) || 0),
        aiUsage: Math.max(Number(existing.aiUsage) || 0, Number(row.aiUsage) || 0),
      });
    };

    for (const u of users || []) {
      const email = normalizeEmail(u.email);
      let role = 'buyer';
      if (email === PLATFORM_ADMIN_EMAIL || u.role === 'admin' || isPlatformAdmin(u)) {
        role = 'admin';
      } else if (realtorOwnerIds.has(String(u.id))) {
        role = 'realtor';
      }

      upsert({
        id: u.id || `user-${email}`,
        name: u.full_name || u.name || (email ? email.split('@')[0] : 'User'),
        email,
        role,
        isRegistered: true,
        company: u.company || u.brokerage || (role === 'admin' ? 'HapSTR' : '—'),
        status: u.is_disabled || u.status === 'suspended' ? 'suspended' : 'active',
        signupDate: u.created_date || new Date().toISOString(),
        country: u.country || '—',
        signupCountry: u.signup_country || u.country || '—',
        signupState: u.signup_state || '',
        signupTrafficSource: u.signup_traffic_source || '—',
        signupReferrer: u.signup_referrer || '',
        workspaceCount: (showcases || []).filter((s) => String(showcaseOwnerId(s)) === String(u.id)).length,
        aiUsage: 0,
        avatarUrl: u.avatar_url || '',
      });
    }

    for (const [i, lead] of uniqueLeadsByEmail(leads || []).entries()) {
      const email = normalizeEmail(lead.email);
      if (!email) continue;
      if (byEmail.has(email)) {
        const existing = byEmail.get(email)!;
        existing.aiUsage = Math.max(Number(existing.aiUsage) || 0, Number(lead.ai_chat_messages) || 0);
        existing.workspaceCount = Math.max(
          Number(existing.workspaceCount) || 0,
          new Set([
            ...((lead.saved_properties as string[]) || []),
            ...((lead.shared_properties as string[]) || []),
            lead.showcase_id,
          ].filter(Boolean)).size,
        );
        if (!existing.country || existing.country === '—') {
          existing.country = lead.country || existing.country || '—';
        }
        if (!existing.signupTrafficSource || existing.signupTrafficSource === '—') {
          existing.signupTrafficSource = lead.first_touch_source || lead.traffic_source || existing.signupTrafficSource || '—';
        }
        if (!existing.signupCountry || existing.signupCountry === '—') {
          existing.signupCountry = lead.country || existing.signupCountry || '—';
        }
        continue;
      }

      upsert({
        id: lead.id || `lead-${i}`,
        name: lead.lead_name || email.split('@')[0],
        email,
        role: 'buyer',
        isRegistered: false,
        company: '—',
        status: 'active',
        signupDate: lead.created_date || lead.first_visit_at || new Date().toISOString(),
        country: lead.country || '—',
        signupCountry: lead.country || '—',
        signupState: lead.state || '',
        signupTrafficSource: lead.first_touch_source || lead.traffic_source || '—',
        signupReferrer: '',
        workspaceCount: new Set([
          ...((lead.saved_properties as string[]) || []),
          ...((lead.shared_properties as string[]) || []),
          lead.showcase_id,
        ].filter(Boolean)).size,
        aiUsage: lead.ai_chat_messages || 0,
        avatarUrl: '',
        city: lead.city,
      });
    }

    const result = [...byEmail.values()].sort(
      (a, b) => (Date.parse(String(b.signupDate)) || 0) - (Date.parse(String(a.signupDate)) || 0),
    );

    const now = Date.now();
    const scoped = since ? result.filter((row) => {
      const created = Date.parse(String(row.signupDate));
      return created >= Date.parse(since) && created <= now;
    }) : result;
    return Response.json({ users: scoped, total: scoped.length });
  } catch (error) {
    const message = error?.message || 'Failed to list users';
    const status = message === 'Unauthorized' || message.includes('Admin access') || message.includes('Accept your')
      ? (message === 'Unauthorized' ? 401 : 403)
      : 500;
    return Response.json({ error: message }, { status });
  }
}