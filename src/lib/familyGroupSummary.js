function parseListItems(value) {
  return (value || '')
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);
}

function normalizeItem(item) {
  return item.toLowerCase().replace(/[^a-z0-9\s]/g, '').trim();
}

function itemsOverlap(a, b) {
  const left = normalizeItem(a);
  const right = normalizeItem(b);
  if (!left || !right) return false;
  if (left.includes(right) || right.includes(left)) return true;

  const leftWords = left.split(/\s+/);
  const rightWords = new Set(right.split(/\s+/));
  return leftWords.some((word) => word.length > 3 && rightWords.has(word));
}

function findSharedItems(items) {
  const shared = [];
  for (let i = 0; i < items.length; i += 1) {
    for (let j = i + 1; j < items.length; j += 1) {
      if (itemsOverlap(items[i], items[j]) && !shared.some((item) => itemsOverlap(item, items[i]))) {
        shared.push(items[i]);
      }
    }
  }
  return shared;
}

function firstName(name) {
  return (name || 'Collaborator').split(' ')[0];
}

const READINESS_RANK = {
  'Ready to Buy': 4,
  Serious: 3,
  Evaluating: 2,
  Browsing: 1,
};

function influenceScore(member) {
  const readinessBonus = {
    'Ready to Buy': 25,
    Serious: 15,
    Evaluating: 5,
    Browsing: 0,
  };

  return (member.score || 0) * 0.6
    + (member.visits || 0) * 2
    + (member.chats || 0) * 1.5
    + (readinessBonus[member.readiness] || 0);
}

function sortComments(comments = []) {
  return [...comments].sort(
    (a, b) => new Date(b.created_date || 0) - new Date(a.created_date || 0),
  );
}

function memberCommentKey(member) {
  return (member.name || '').trim().toLowerCase();
}

export function buildMemberSummaries(members = []) {
  return members.map((member) => ({
    id: member.id,
    name: member.lead_name || 'Collaborator',
    priorities: parseListItems(member.ai_key_priorities),
    concerns: parseListItems(member.ai_concerns),
    score: member.buyer_intent_score || 0,
    readiness: member.purchase_readiness || 'Browsing',
    visits: member.number_of_visits || 0,
    chats: member.ai_chat_messages || 0,
    lastActivity: member.last_activity || member.created_date || null,
  }));
}

function describeGroupComposition(summaries) {
  const leader = [...summaries].sort((a, b) => influenceScore(b) - influenceScore(a))[0];
  const others = summaries.filter((member) => member.id !== leader.id);

  if (!others.length) {
    return `${leader.name} is evaluating solo (${leader.score}/100, ${leader.readiness})`;
  }

  const roles = [
    `${leader.name} (${leader.score}/100, ${leader.readiness}${leader.readiness === 'Ready to Buy' ? ', decision lead' : ', most engaged'})`,
    ...others.map((member) => {
      const role = member.readiness === 'Evaluating'
        ? 'still evaluating'
        : member.readiness === 'Browsing'
          ? 'early stage'
          : member.readiness.toLowerCase();
      return `${member.name} (${member.score}/100, ${role})`;
    }),
  ];

  return `${roles.join(' and ')} are co-deciding on this listing`;
}

function buildAgreedMustHaves(summaries, comments) {
  const sharedPriorities = findSharedItems(summaries.flatMap((member) => member.priorities));
  const discussionSignals = [];

  for (const comment of sortComments(comments).slice(0, 4)) {
    const text = (comment.content || '').toLowerCase();
    if (/\b(love|perfect|great|good|validated|works for us|big plus)\b/.test(text)) {
      const snippet = comment.content.length > 45
        ? `${comment.content.slice(0, 45)}…`
        : comment.content;
      discussionSignals.push(`${comment.author_name} endorsed: "${snippet}"`);
    }
  }

  if (sharedPriorities.length && discussionSignals.length) {
    return `Aligned on ${sharedPriorities.slice(0, 2).join(' and ')}; ${discussionSignals[0]}`;
  }
  if (sharedPriorities.length) {
    return `Only confirmed mutual must-have so far: ${sharedPriorities.slice(0, 3).join(', ')}`;
  }
  if (discussionSignals.length) {
    return `No shared priority locked yet, but discussion shows momentum — ${discussionSignals[0]}`;
  }
  return 'No mutual must-haves confirmed yet — group is still surfacing priorities';
}

function buildOpenItems(summaries, sharedPriorities) {
  const openPriorities = summaries.flatMap((member) => {
    const unsettled = member.priorities.filter(
      (priority) => !sharedPriorities.some((shared) => itemsOverlap(shared, priority)),
    );
    if (!unsettled.length) return [];
    return `${firstName(member.name)}: ${unsettled.slice(0, 2).join(', ')}`;
  });

  const openConcerns = summaries.flatMap((member) => {
    if (!member.concerns.length) return [];
    return `${firstName(member.name)} — ${member.concerns.slice(0, 2).join(', ')}`;
  });

  const parts = [];
  if (openPriorities.length) parts.push(`Open priorities — ${openPriorities.join('; ')}`);
  if (openConcerns.length) parts.push(`Unresolved concerns — ${openConcerns.join('; ')}`);

  return parts.length
    ? parts.join('. ')
    : 'All stated priorities and concerns appear addressed in workspace — verify on contact';
}

function buildUnsettledConflicts(summaries) {
  const readyMembers = summaries.filter((member) => member.readiness === 'Ready to Buy');
  const slowerMembers = summaries.filter(
    (member) => (READINESS_RANK[member.readiness] || 0) < READINESS_RANK['Ready to Buy'],
  );

  const conflicts = [];

  if (readyMembers.length && slowerMembers.length) {
    const readyNames = readyMembers.map((member) => firstName(member.name)).join(' & ');
    const slowNames = slowerMembers.map((member) => firstName(member.name)).join(' & ');
    conflicts.push(
      `Timeline split — ${readyNames} ready to move, but ${slowNames} still weighing trade-offs`,
    );
  }

  const concernGroups = summaries
    .filter((member) => member.concerns.length)
    .map((member) => ({
      name: firstName(member.name),
      concerns: member.concerns,
    }));

  if (concernGroups.length >= 2) {
    const uniqueConcernSets = concernGroups.filter(
      (group, index) => !concernGroups.slice(0, index).some((other) =>
        group.concerns.some((concern) =>
          other.concerns.some((otherConcern) => itemsOverlap(concern, otherConcern)),
        ),
      ),
    );
    if (uniqueConcernSets.length >= 2) {
      conflicts.push(
        `Location/lifestyle tension — ${uniqueConcernSets
          .map((group) => `${group.name} (${group.concerns.slice(0, 2).join(', ')})`)
          .join(' vs ')}`,
      );
    }
  }

  const priorityGaps = summaries
    .map((member) => {
      const unique = member.priorities.filter(
        (priority) => !summaries.some((other) =>
          other.id !== member.id && other.priorities.some((otherPriority) => itemsOverlap(priority, otherPriority)),
        ),
      );
      if (!unique.length) return null;
      return `${firstName(member.name)} wants ${unique.slice(0, 2).join(', ')} without partner overlap`;
    })
    .filter(Boolean);

  if (priorityGaps.length >= 2) {
    conflicts.push(`Priority mismatch — ${priorityGaps.slice(0, 2).join('; ')}`);
  }

  return conflicts.length
    ? conflicts.slice(0, 2).join('. ')
    : 'No major conflict surfaced yet — group appears directionally aligned';
}

function buildDiscussionState(summaries, comments) {
  const sorted = sortComments(comments);
  if (!sorted.length) {
    return 'No workspace discussion logged yet — first contact should prompt them to compare notes together';
  }

  const latest = sorted[0];
  const latestSnippet = latest.content.length > 60
    ? `${latest.content.slice(0, 60)}…`
    : latest.content;

  const unanswered = sorted.find((comment) => {
    const author = (comment.author_name || '').toLowerCase();
    const laterComments = sorted.filter(
      (other) => new Date(other.created_date || 0) > new Date(comment.created_date || 0),
    );
    const authorMember = summaries.find((member) => memberCommentKey(member).includes(author.split(' ')[0]));
    if (!authorMember) return false;
    const othersResponded = laterComments.some((other) =>
      (other.author_name || '').toLowerCase() !== author,
    );
    return !othersResponded;
  });

  if (unanswered && unanswered.id !== latest.id) {
    const snippet = unanswered.content.length > 50
      ? `${unanswered.content.slice(0, 50)}…`
      : unanswered.content;
    return `Latest: ${latest.author_name} — "${latestSnippet}". Still unanswered: ${unanswered.author_name} — "${snippet}"`;
  }

  const distinctAuthors = new Set(sorted.map((comment) => comment.author_name)).size;
  if (distinctAuthors < summaries.length) {
    return `Latest: ${latest.author_name} — "${latestSnippet}". Not all stakeholders have weighed in yet`;
  }

  return `Latest: ${latest.author_name} — "${latestSnippet}" — group has not reached a joint conclusion on this thread`;
}

function buildBallHolder(summaries, comments) {
  const readyMembers = summaries.filter((member) => member.readiness === 'Ready to Buy');
  const notReady = summaries.filter(
    (member) => (READINESS_RANK[member.readiness] || 0) < READINESS_RANK['Ready to Buy'],
  );

  if (readyMembers.length && notReady.length) {
    const holder = [...notReady].sort(
      (a, b) => (READINESS_RANK[a.readiness] || 0) - (READINESS_RANK[b.readiness] || 0),
    )[0];
    const waitingNames = readyMembers.map((member) => firstName(member.name)).join(' & ');
    return `${firstName(holder.name)} has the ball — ${waitingNames} ${readyMembers.length === 1 ? 'is' : 'are'} ready and likely waiting for ${firstName(holder.name)} to reply or align`;
  }

  const sortedComments = sortComments(comments);
  if (sortedComments.length) {
    const latestAuthor = (sortedComments[0].author_name || '').toLowerCase();
    const latestMember = summaries.find((member) => memberCommentKey(member).includes(latestAuthor.split(' ')[0]));
    const others = summaries.filter((member) => member.id !== latestMember?.id);
    if (latestMember && others.length) {
      const waitingOn = others
        .map((member) => firstName(member.name))
        .join(' & ');
      return `${waitingOn} has the ball — ${firstName(latestMember.name)} raised the last open thread and is waiting for a response`;
    }
  }

  const leastEngaged = [...summaries].sort(
    (a, b) => (a.chats + a.visits) - (b.chats + b.visits),
  )[0];
  if (summaries.length > 1 && leastEngaged) {
    return `${firstName(leastEngaged.name)} has the ball — least active in the workspace; a nudge may be needed before the group decides`;
  }

  return `${firstName(summaries[0]?.name)} has the ball — awaiting next move from the buyer side`;
}

function buildRealtorHeadsUp(summaries, sharedPriorities, comments) {
  const leader = [...summaries].sort((a, b) => influenceScore(b) - influenceScore(a))[0];
  const openConcern = summaries.flatMap((member) => member.concerns)[0];
  const hasDiscussion = comments.length > 0;
  const readyCount = summaries.filter((member) => member.readiness === 'Ready to Buy').length;

  if (readyCount && openConcern) {
    return `Lead with ${sharedPriorities[0] || 'shared wins'}; resolve "${openConcern}" before discussing offer — ${firstName(leader.name)} is your best entry point`;
  }
  if (hasDiscussion) {
    return `Reference their workspace discussion first; avoid a generic pitch — help them settle open items before pushing next steps`;
  }
  return `Open by asking what they concluded together; ${firstName(leader.name)} likely speaks for the group but confirm all voices`;
}

export function buildFamilyGroupSummaryBullets(members = [], comments = []) {
  if (!members.length) {
    return ['No collaborator data is available for this family workspace yet.'];
  }

  const summaries = buildMemberSummaries(members);
  const sortedComments = sortComments(comments);

  if (members.length === 1) {
    const member = summaries[0];
    const openConcerns = member.concerns.slice(0, 2);
    const openPriorities = member.priorities.slice(0, 2);
    return [
      `${member.name} is evaluating independently (${member.score}/100, ${member.readiness})`,
      openPriorities.length
        ? `Must-haves still on the table: ${openPriorities.join(', ')}`
        : 'Must-haves not yet confirmed in workspace',
      openConcerns.length
        ? `Unsettled concerns: ${openConcerns.join(', ')}`
        : 'No major concerns flagged yet',
      sortedComments[0]
        ? `Latest note: "${sortedComments[0].content.slice(0, 55)}${sortedComments[0].content.length > 55 ? '…' : ''}"`
        : 'No workspace discussion yet — buyer has not left notes',
      `${firstName(member.name)} has the ball — waiting on their reply or next visit`,
      `Realtor heads-up: confirm ${openConcerns[0] || 'open priorities'} before proposing a showing or offer`,
    ].filter(Boolean);
  }

  const sharedPriorities = findSharedItems(summaries.flatMap((member) => member.priorities));

  return [
    `Group: ${describeGroupComposition(summaries)}`,
    `Agreed must-haves: ${buildAgreedMustHaves(summaries, sortedComments)}`,
    `Still on the table: ${buildOpenItems(summaries, sharedPriorities)}`,
    `Unsettled conflicts: ${buildUnsettledConflicts(summaries)}`,
    `Discussion state: ${buildDiscussionState(summaries, sortedComments)}`,
    `Who has the ball: ${buildBallHolder(summaries, sortedComments)}`,
    `Realtor heads-up: ${buildRealtorHeadsUp(summaries, sharedPriorities, sortedComments)}`,
  ].slice(0, 7);
}

export function buildFamilyGroupSummaryText(members = [], comments = []) {
  return buildFamilyGroupSummaryBullets(members, comments)
    .map((bullet) => `• ${bullet}`)
    .join('\n');
}

export function buildFamilySummaryPrompt(members, comments = [], propertyTitle = '') {
  const memberBlocks = members.map((member) => `
${member.lead_name}:
- Priorities: ${member.ai_key_priorities || 'Unknown'}
- Concerns: ${member.ai_concerns || 'Unknown'}
- Readiness: ${member.purchase_readiness || 'Browsing'}
- Intent score: ${member.buyer_intent_score || 0}/100
- Visits: ${member.number_of_visits || 0}
- AI chats: ${member.ai_chat_messages || 0}
- Last activity: ${member.last_activity || 'Unknown'}
`.trim()).join('\n\n');

  const commentBlock = comments.length
    ? sortComments(comments)
      .map((comment) => `- ${comment.author_name} (${comment.created_date || 'unknown date'}): "${comment.content}"`)
      .join('\n')
    : 'No workspace comments recorded.';

  return `You are briefing a realtor BEFORE they contact a collaborative buyer group for listing "${propertyTitle}".

The summary must reflect conclusions after stakeholders have discussed — not a raw list of individual preferences.

COLLABORATORS:
${memberBlocks}

WORKSPACE DISCUSSION (most recent first):
${commentBlock}

Write exactly 5–7 bullet points. Each bullet starts with "- " and stays under 22 words.
Use this structure:
1. Group — who is involved and where the group stands overall
2. Agreed must-haves — what they have aligned on from discussion
3. Still on the table — mutual or individual items not yet settled
4. Unsettled conflicts — tensions, readiness gaps, or blocking disagreements
5. Discussion state — latest thread and what remains unanswered
6. Who has the ball — who the realtor should expect to reply or unblock next (e.g. spouse still evaluating)
7. Realtor heads-up — how to open the call; what not to push yet

Focus on actionable intelligence. No intro paragraph. No bullet labels like "Group:" — write direct briefing lines.`;
}
