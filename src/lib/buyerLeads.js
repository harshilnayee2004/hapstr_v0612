import { differenceInCalendarDays, startOfDay } from 'date-fns';

const PENDING_SHARE_EMAIL_SUFFIX = '@share.pending';

const SHARE_CHANNEL_LABELS = {
  airdrop: 'AirDrop',
  imessage: 'iMessage',
  whatsapp: 'WhatsApp',
  mail: 'Mail',
  instagram: 'Instagram',
  linkedin: 'LinkedIn',
  facebook: 'Facebook',
  copy: 'Copy Link',
  more: 'Share',
};

/** Placeholder email used when an agent shares via social — not a registered buyer. */
export function isPendingShareEmail(email) {
  return typeof email === 'string' && email.toLowerCase().endsWith(PENDING_SHARE_EMAIL_SUFFIX);
}

/** True when a row represents a buyer who logged in / left contact info. */
export function isRegisteredBuyerLead(lead) {
  if (!lead || lead._trafficOnly) return false;
  if (isPendingShareEmail(lead.email)) return false;
  return Boolean(lead.email || lead.phone);
}

function shareChannelFromPendingEmail(email) {
  if (!isPendingShareEmail(email)) return null;
  return email.split('.')[0]?.toLowerCase() || null;
}

/** True when a lead row is the listing agent viewing their own showcase. */
export function isAgentOwnLead(lead, agent) {
  if (!agent?.email || !lead?.email) return false;
  return lead.email.toLowerCase() === agent.email.toLowerCase();
}

/** Drop the logged-in agent's own browsing activity from buyer lead lists. */
export function excludeAgentOwnLeads(leads, agent) {
  if (!agent) return leads ?? [];
  return (leads ?? []).filter((lead) => !isAgentOwnLead(lead, agent));
}

/** Split combined household names like "Sarah & Mike Thompson" into individual names. */
export function splitCombinedLeadName(name) {
  if (!name || !name.includes('&')) return [name?.trim()].filter(Boolean);

  const [left, right] = name.split('&').map((part) => part.trim());
  if (!left || !right) return [name.trim()];

  const rightWords = right.split(/\s+/);
  const sharedLastName = rightWords.length > 1 ? rightWords[rightWords.length - 1] : '';
  const leftWords = left.split(/\s+/);

  if (leftWords.length === 1 && sharedLastName) {
    return [`${leftWords[0]} ${sharedLastName}`, right];
  }

  return [left, right];
}

function scaleMetric(value, ratio, min = 0) {
  if (value == null) return value;
  return Math.max(min, Math.round(value * ratio));
}

function buildCollaboratorLeadFromHousehold(lead, collaboratorName, index) {
  const ratio = 0.55;
  return {
    ...lead,
    id: `${lead.id}--member-${index}`,
    lead_name: collaboratorName,
    email: null,
    phone: null,
    status: lead.status === 'Hot' ? 'Engaged' : lead.status,
    buyer_intent_score: scaleMetric(lead.buyer_intent_score, ratio, 20),
    number_of_visits: scaleMetric(lead.number_of_visits, ratio, 1),
    session_duration: scaleMetric(lead.session_duration, ratio),
    model_time_spent: scaleMetric(lead.model_time_spent, ratio),
    ai_chat_messages: scaleMetric(lead.ai_chat_messages, ratio),
    listing_shares: 0,
    collaborators_count: 0,
    _derivedFromLeadId: lead.id,
    _workspaceMember: true,
  };
}

function buildCollaboratorLeadFromInvite(invite, inviterLead) {
  const name = invite.invitee_name || invite.invitee_email;
  return {
    id: `invite-${invite.id}`,
    lead_name: name,
    email: invite.invitee_email,
    showcase_id: invite.showcase_id,
    property_viewed: inviterLead?.property_viewed || null,
    status: invite.status === 'accepted' ? 'Engaged' : 'New',
    buyer_intent_score: invite.status === 'accepted' ? 35 : 15,
    buyer_profile_type: inviterLead?.buyer_profile_type || 'Unknown',
    purchase_readiness: 'Browsing',
    number_of_visits: invite.status === 'accepted' ? 1 : 0,
    collaborators_count: 0,
    listing_shares: 0,
    first_touch_source: 'Agent Invitation',
    traffic_source: 'Agent Invitation',
    source: 'Agent Invitation',
    created_date: invite.created_date,
    last_activity: invite.updated_date || invite.created_date,
    _workspaceInviteId: invite.id,
    _invitedByLeadId: inviterLead?.id || null,
    _workspaceMember: true,
  };
}

/**
 * Treat each buyer as an independent lead in list views.
 * Splits legacy combined household names and adds workspace invitees
 * who do not yet have their own buyer record.
 */
export function expandBuyerLeadsForDisplay(leads, workspaceInvites = []) {
  const expanded = [];
  const seenEmails = new Set();

  for (const lead of leads ?? []) {
    const names = splitCombinedLeadName(lead.lead_name);

    if (names.length === 1) {
      expanded.push({ ...lead, lead_name: names[0] });
      if (lead.email) seenEmails.add(lead.email.toLowerCase());
      continue;
    }

    const [primaryName, ...collaboratorNames] = names;
    expanded.push({ ...lead, lead_name: primaryName });
    if (lead.email) seenEmails.add(lead.email.toLowerCase());

    collaboratorNames.forEach((collaboratorName, index) => {
      expanded.push(buildCollaboratorLeadFromHousehold(lead, collaboratorName, index));
    });
  }

  for (const invite of workspaceInvites ?? []) {
    const email = invite.invitee_email?.toLowerCase();
    if (!email || seenEmails.has(email)) continue;
    // Social shares use @share.pending until the recipient registers.
    if (isPendingShareEmail(email)) continue;

    const inviterLead = (leads ?? []).find((lead) => lead.showcase_id === invite.showcase_id);
    expanded.push(buildCollaboratorLeadFromInvite(invite, inviterLead));
    seenEmails.add(email);
  }

  return expanded;
}

function buildTrafficFromShareInvite(invite, inviterLead) {
  const channelId = shareChannelFromPendingEmail(invite.invitee_email) || 'share';
  const channelLabel = SHARE_CHANNEL_LABELS[channelId] || channelId;
  const clickCount = invite.link_click_count || 1;

  return {
    id: `traffic-${invite.id}`,
    lead_name: invite.invitee_name || `${channelLabel} visitor`,
    email: null,
    phone: null,
    showcase_id: invite.showcase_id,
    property_viewed: inviterLead?.property_viewed || null,
    status: 'Traffic',
    buyer_intent_score: 0,
    buyer_profile_type: 'Unknown',
    purchase_readiness: 'Browsing',
    number_of_visits: clickCount,
    collaborators_count: 0,
    listing_shares: 0,
    first_touch_source: 'Agent Invitation',
    traffic_source: channelLabel,
    source: 'Agent Invitation',
    created_date: invite.last_link_clicked_at || invite.created_date,
    last_activity: invite.last_link_clicked_at || invite.created_date,
    _workspaceInviteId: invite.id,
    _trafficOnly: true,
    _shareChannel: channelId,
  };
}

/**
 * Pending social shares that were clicked but never converted to a registered buyer.
 */
export function expandShareInviteTraffic(workspaceInvites = [], leads = []) {
  const registeredEmails = new Set(
    (leads ?? [])
      .map((lead) => lead.email?.toLowerCase())
      .filter((email) => email && !isPendingShareEmail(email)),
  );

  return (workspaceInvites ?? [])
    .filter((invite) => {
      const email = invite.invitee_email?.toLowerCase();
      if (!isPendingShareEmail(email)) return false;
      if (invite.status === 'accepted') return false;
      if (registeredEmails.has(email)) return false;
      return (invite.link_click_count || 0) > 0;
    })
    .map((invite) => {
      const inviterLead = (leads ?? []).find((lead) => lead.showcase_id === invite.showcase_id);
      return buildTrafficFromShareInvite(invite, inviterLead);
    });
}

/** Registered buyer leads plus click-only traffic from unconverted share links. */
export function prepareBuyerIntelligenceRows(leads, workspaceInvites = []) {
  const registeredLeads = expandBuyerLeadsForDisplay(leads, workspaceInvites);
  const traffic = expandShareInviteTraffic(workspaceInvites, leads);

  return [...registeredLeads, ...traffic].sort(
    (a, b) => new Date(b.last_activity || b.created_date || 0) - new Date(a.last_activity || a.created_date || 0),
  );
}

function normalizeLeadName(name) {
  return name?.trim().toLowerCase() || '';
}

function getLastName(name) {
  const parts = name?.trim().split(/\s+/) || [];
  return parts.length > 1 ? parts[parts.length - 1].toLowerCase() : '';
}

function buildFamilyGroupLead(members) {
  const primary = [...members].sort(
    (a, b) => (b.buyer_intent_score || 0) - (a.buyer_intent_score || 0),
  )[0];

  const firstNames = members
    .map((m) => m.lead_name?.trim().split(/\s+/)[0])
    .filter(Boolean);
  const sharedLastName = getLastName(members[0]?.lead_name || '');
  const displayName = members.length > 1
    ? sharedLastName && firstNames.length === members.length
      ? `${firstNames.join(' & ')} ${sharedLastName.charAt(0).toUpperCase()}${sharedLastName.slice(1)}`
      : members.map((m) => m.lead_name).join(' & ')
    : members[0].lead_name;

  const latestMember = [...members].sort(
    (a, b) => new Date(b.last_activity || b.created_date || 0) - new Date(a.last_activity || a.created_date || 0),
  )[0];

  const earliestJoined = members.reduce((earliest, member) => {
    const joined = member.created_date || member.first_visit_at;
    if (!joined) return earliest;
    if (!earliest || new Date(joined) < new Date(earliest)) return joined;
    return earliest;
  }, null);

  const statuses = members.map((m) => m.status).filter(Boolean);
  const statusPriority = ['Hot', 'Converted', 'Engaged', 'New', 'Lost'];
  const groupStatus = statusPriority.find((status) => statuses.includes(status)) || primary.status;

  return {
    ...primary,
    id: `family-${primary.showcase_id}-${primary.id}`,
    lead_name: displayName,
    buyer_intent_score: Math.max(...members.map((m) => m.buyer_intent_score || 0)),
    number_of_visits: members.reduce((sum, m) => sum + (m.number_of_visits || 0), 0),
    session_duration: members.reduce((sum, m) => sum + (m.session_duration || 0), 0),
    model_time_spent: members.reduce((sum, m) => sum + (m.model_time_spent || 0), 0),
    ai_chat_messages: members.reduce((sum, m) => sum + (m.ai_chat_messages || 0), 0),
    collaborators_count: Math.max(0, members.length - 1),
    active_days: Math.max(...members.map((m) => m.active_days || m.number_of_visits || 1)),
    status: groupStatus,
    last_activity: latestMember.last_activity || latestMember.created_date,
    created_date: earliestJoined || primary.created_date,
    _isFamilyGroup: members.length > 1,
    _familyMembers: members,
    _primaryLead: primary,
  };
}

/**
 * Group individual buyer rows into family workspace units per listing.
 * Anchors are buyers who invited collaborators or have workspace members.
 */
export function groupBuyerLeadsByFamily(leads, workspaceInvites = []) {
  const individuals = (leads ?? []).filter(
    (lead) => !lead._workspaceMember && !lead._workspaceInviteId && !lead._derivedFromLeadId && !lead._trafficOnly,
  );

  const assigned = new Set();
  const groups = [];

  const invitesByShowcaseInviter = new Map();
  for (const invite of workspaceInvites) {
    if (isPendingShareEmail(invite.invitee_email) && invite.status !== 'accepted') continue;
    const key = `${invite.showcase_id}::${normalizeLeadName(invite.inviter_name)}`;
    if (!invitesByShowcaseInviter.has(key)) invitesByShowcaseInviter.set(key, []);
    invitesByShowcaseInviter.get(key).push(invite);
  }

  const isAnchor = (lead) => {
    const key = `${lead.showcase_id}::${normalizeLeadName(lead.lead_name)}`;
    const sentInvites = invitesByShowcaseInviter.get(key) || [];
    return sentInvites.length > 0 || (lead.collaborators_count || 0) > 0;
  };

  const collectFamilyMembers = (anchor) => {
    const members = [anchor];
    const key = `${anchor.showcase_id}::${normalizeLeadName(anchor.lead_name)}`;
    const invites = invitesByShowcaseInviter.get(key) || [];

    for (const invite of invites) {
      const inviteeLead = individuals.find(
        (lead) => lead.showcase_id === anchor.showcase_id
          && lead.email?.toLowerCase() === invite.invitee_email?.toLowerCase(),
      );

      if (inviteeLead && !members.some((member) => member.id === inviteeLead.id)) {
        members.push(inviteeLead);
      } else if (!inviteeLead && invite.invitee_name && !isPendingShareEmail(invite.invitee_email)) {
        members.push({
          id: `invite-only-${invite.id}`,
          lead_name: invite.invitee_name,
          email: invite.invitee_email,
          showcase_id: anchor.showcase_id,
          property_viewed: anchor.property_viewed,
          buyer_intent_score: invite.status === 'accepted' ? 25 : 10,
          number_of_visits: invite.status === 'accepted' ? 1 : 0,
          _workspaceMember: true,
        });
      }
    }

    if (members.length === 1 && (anchor.collaborators_count || 0) > 0) {
      const sharedLastName = getLastName(anchor.lead_name);
      if (sharedLastName) {
        for (const other of individuals) {
          if (other.id === anchor.id || assigned.has(other.id)) continue;
          if (other.showcase_id !== anchor.showcase_id) continue;
          if (getLastName(other.lead_name) !== sharedLastName) continue;
          if (!members.some((member) => member.id === other.id)) members.push(other);
        }
      }
    }

    return members;
  };

  for (const lead of individuals) {
    if (assigned.has(lead.id) || !isAnchor(lead)) continue;

    const members = collectFamilyMembers(lead);
    members.forEach((member) => {
      if (member.id && !String(member.id).startsWith('invite-only-')) assigned.add(member.id);
    });
    groups.push(buildFamilyGroupLead(members));
  }

  for (const lead of individuals) {
    if (assigned.has(lead.id)) continue;
    assigned.add(lead.id);
    groups.push(buildFamilyGroupLead([lead]));
  }

  return groups.sort(
    (a, b) => new Date(b.last_activity || b.created_date || 0) - new Date(a.last_activity || a.created_date || 0),
  );
}

/** Platform activity: active days out of total days from joined to last seen. */
export function getPlatformActivity(lead) {
  const joined = lead.created_date || lead.first_visit_at || lead.first_login_at;
  if (!joined) return null;

  const joinedDay = startOfDay(new Date(joined));
  const lastSeenDay = startOfDay(new Date(lead.last_activity || joined));
  const totalDays = Math.max(1, differenceInCalendarDays(lastSeenDay, joinedDay));

  const rawActive = lead.active_days != null
    ? lead.active_days
    : (lead.number_of_visits || 1);
  const activeDays = Math.min(Math.max(1, rawActive), totalDays);

  return { activeDays, totalDays };
}

/** Buyer + invited workspace members for a listing (1 + collaborators). */
export function getWorkspaceMemberCount(buyerLead, invites = [], buyerName = '') {
  if (!buyerLead) return 1;

  const showcaseId = buyerLead.showcase_id;
  if (!showcaseId) return 1;

  const showcaseInvites = (invites ?? []).filter((inv) => inv.showcase_id === showcaseId);
  const normalizedBuyer = buyerName.trim().toLowerCase();
  const buyerFirst = normalizedBuyer.split(' ')[0];

  const sentByBuyer = showcaseInvites.filter((inv) => {
    if (isPendingShareEmail(inv.invitee_email) && inv.status !== 'accepted') return false;
    if (!inv.inviter_name) return false;
    const inviter = inv.inviter_name.trim().toLowerCase();
    return inviter === normalizedBuyer || inviter.split(' ')[0] === buyerFirst;
  });

  const invitedCount = sentByBuyer.length > 0
    ? sentByBuyer.length
    : (buyerLead.collaborators_count || 0);

  return 1 + invitedCount;
}

/** Lead rows for listings this buyer has actually viewed (one per showcase). */
export function getBuyerViewedLeads(buyer, allLeads = []) {
  if (!buyer) return [];

  const email = buyer.email?.toLowerCase();
  const pool = (allLeads ?? []).filter((l) => l.showcase_id && !l._workspaceMember && !l._workspaceInviteId);

  let matched = [];
  if (email) {
    matched = pool.filter((l) => l.email?.toLowerCase() === email);
  } else {
    matched = pool.filter((l) => l.id === buyer.id);
  }

  const byShowcase = new Map();
  for (const row of matched) {
    const existing = byShowcase.get(row.showcase_id);
    const rowActivity = new Date(row.last_activity || row.created_date || 0).getTime();
    const existingActivity = existing
      ? new Date(existing.last_activity || existing.created_date || 0).getTime()
      : 0;
    if (!existing || rowActivity >= existingActivity) {
      byShowcase.set(row.showcase_id, row);
    }
  }

  return [...byShowcase.values()].sort(
    (a, b) => new Date(b.last_activity || b.created_date || 0) - new Date(a.last_activity || a.created_date || 0),
  );
}
