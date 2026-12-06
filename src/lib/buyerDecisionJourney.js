import { differenceInDays } from 'date-fns';
import { buildMemberSummaries } from '@/lib/familyGroupSummary';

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

function daysPendingSince(isoDate) {
  if (!isoDate) return 0;
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return 0;
  return Math.max(0, differenceInDays(new Date(), date));
}

function memberByAuthor(summaries, authorName) {
  const author = (authorName || '').toLowerCase();
  return summaries.find((member) => member.name.toLowerCase().includes(author.split(' ')[0]));
}

function otherMemberNames(summaries, excludeName) {
  return summaries
    .filter((member) => member.name !== excludeName)
    .map((member) => firstName(member.name));
}

function buildDecisionMakers(summaries) {
  const ranked = [...summaries].sort((a, b) => influenceScore(b) - influenceScore(a));
  const totalInfluence = ranked.reduce((sum, member) => sum + influenceScore(member), 0) || 1;

  return ranked.map((member, index) => ({
    id: member.id || member.name,
    name: member.name,
    role: index === 0 ? 'Primary decision influence' : index === 1 ? 'Strong influencer' : 'Contributor',
    score: member.score,
    readiness: member.readiness,
    visits: member.visits,
    chats: member.chats,
    influencePercent: Math.round((influenceScore(member) / totalInfluence) * 100),
    isPrimary: index === 0,
  }));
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
    return {
      name: firstName(holder.name),
      summary: `${firstName(holder.name)} needs to align before the group can move forward`,
      waitingOn: waitingNames,
      reason: 'Readiness gap between stakeholders',
    };
  }

  const sortedComments = sortComments(comments);
  if (sortedComments.length) {
    const latest = sortedComments[0];
    const authorMember = memberByAuthor(summaries, latest.author_name);
    const others = otherMemberNames(summaries, authorMember?.name);
    if (authorMember && others.length) {
      return {
        name: others[0],
        summary: `${others.join(' or ')} should respond to ${firstName(authorMember.name)}'s latest thread`,
        waitingOn: others.join(', '),
        reason: 'Latest workspace comment awaiting reply',
      };
    }
  }

  const leastEngaged = [...summaries].sort((a, b) => (a.chats + a.visits) - (b.chats + b.visits))[0];
  return {
    name: firstName(leastEngaged?.name || summaries[0]?.name),
    summary: `${firstName(leastEngaged?.name || summaries[0]?.name)} is the least active stakeholder`,
    waitingOn: firstName(leastEngaged?.name || summaries[0]?.name),
    reason: 'Low workspace engagement',
  };
}

function buildObstacles(summaries) {
  const obstacles = [];
  const readyMembers = summaries.filter((member) => member.readiness === 'Ready to Buy');
  const slowerMembers = summaries.filter(
    (member) => (READINESS_RANK[member.readiness] || 0) < READINESS_RANK['Ready to Buy'],
  );

  if (readyMembers.length && slowerMembers.length) {
    obstacles.push({
      id: 'timeline-split',
      title: 'Timeline mismatch',
      description: `${readyMembers.map((m) => firstName(m.name)).join(' & ')} ready to move; ${slowerMembers.map((m) => firstName(m.name)).join(' & ')} still evaluating`,
      severity: 'high',
      stakeholders: [...readyMembers, ...slowerMembers].map((m) => m.name),
    });
  }

  const concernGroups = summaries
    .filter((member) => member.concerns.length)
    .map((member) => ({ name: member.name, concerns: member.concerns }));

  if (concernGroups.length >= 2) {
    const uniqueSets = concernGroups.filter((group, index) => !concernGroups.slice(0, index).some((other) =>
      group.concerns.some((concern) =>
        other.concerns.some((otherConcern) => itemsOverlap(concern, otherConcern)),
      ),
    ));
    if (uniqueSets.length >= 2) {
      obstacles.push({
        id: 'lifestyle-tension',
        title: 'Competing lifestyle priorities',
        description: uniqueSets
          .map((group) => `${firstName(group.name)}: ${group.concerns.slice(0, 2).join(', ')}`)
          .join(' vs '),
        severity: 'medium',
        stakeholders: uniqueSets.map((group) => group.name),
      });
    }
  }

  summaries.forEach((member) => {
    member.concerns.forEach((concern) => {
      obstacles.push({
        id: `concern-${member.id}-${normalizeItem(concern)}`,
        title: concern,
        description: `${firstName(member.name)} flagged this as a blocker`,
        severity: 'medium',
        stakeholders: [member.name],
      });
    });
  });

  return obstacles.slice(0, 6);
}

function buildTopics(summaries, comments) {
  const topics = [];
  const sharedPriorities = findSharedItems(summaries.flatMap((member) => member.priorities));
  const sortedComments = sortComments(comments);
  const ball = buildBallHolder(summaries, comments);

  sharedPriorities.forEach((priority) => {
    const endorsers = sortedComments
      .filter((comment) => (comment.content || '').toLowerCase().includes(priority.toLowerCase().slice(0, 8)))
      .map((comment) => comment.author_name)
      .filter(Boolean);
    topics.push({
      id: `resolved-${normalizeItem(priority)}`,
      title: priority,
      status: 'resolved',
      category: 'Agreement',
      conclusion: `Group aligned on ${priority}`,
      compromise: endorsers.length > 1
        ? `${[...new Set(endorsers)].map(firstName).join(' & ')} both validated this in workspace`
        : 'Mutual priority confirmed across stakeholders',
      daysPending: 0,
      ballHolder: null,
      nextResponder: null,
      raisedBy: endorsers[0] || summaries[0]?.name,
      startedAt: sortedComments[0]?.created_date || summaries[0]?.lastActivity,
    });
  });

  summaries.forEach((member) => {
    const unsettledPriorities = member.priorities.filter(
      (priority) => !sharedPriorities.some((shared) => itemsOverlap(shared, priority)),
    );
    unsettledPriorities.forEach((priority) => {
      topics.push({
        id: `open-priority-${member.id}-${normalizeItem(priority)}`,
        title: priority,
        status: 'open',
        category: 'Priority',
        conclusion: null,
        compromise: null,
        daysPending: daysPendingSince(member.lastActivity),
        ballHolder: ball.name,
        nextResponder: otherMemberNames(summaries, member.name).join(' or ') || 'Realtor',
        raisedBy: member.name,
        startedAt: member.lastActivity,
      });
    });
  });

  sortedComments.forEach((comment) => {
    const author = comment.author_name;
    const laterReply = sortedComments.find((other) =>
      other.author_name !== author
      && new Date(other.created_date || 0) > new Date(comment.created_date || 0),
    );
    const isQuestion = /[?]|could we|how does|need to compare|what about/i.test(comment.content || '');
    const isPositive = /\b(love|perfect|great|good|validated|works for us|big plus)\b/i.test(comment.content || '');

    if (isPositive && !topics.some((topic) => topic.title === comment.content.slice(0, 40))) {
      topics.push({
        id: `resolved-comment-${comment.id}`,
        title: comment.content.length > 72 ? `${comment.content.slice(0, 72)}…` : comment.content,
        status: 'resolved',
        category: 'Discussion',
        conclusion: `${firstName(author)} endorsed this in workspace`,
        compromise: null,
        daysPending: 0,
        ballHolder: null,
        nextResponder: null,
        raisedBy: author,
        startedAt: comment.created_date,
      });
      return;
    }

    if (!laterReply && (isQuestion || comment.type === 'note')) {
      topics.push({
        id: `open-comment-${comment.id}`,
        title: comment.content.length > 72 ? `${comment.content.slice(0, 72)}…` : comment.content,
        status: 'open',
        category: 'Discussion',
        conclusion: null,
        compromise: null,
        daysPending: daysPendingSince(comment.created_date),
        ballHolder: otherMemberNames(summaries, author)[0] || ball.name,
        nextResponder: otherMemberNames(summaries, author).join(' or ') || 'Realtor',
        raisedBy: author,
        startedAt: comment.created_date,
      });
    }
  });

  return topics;
}

export function buildDecisionJourney(members = [], comments = []) {
  if (!members.length) {
    return {
      decisionMakers: [],
      ballHolder: null,
      unresolvedTopics: [],
      obstacles: [],
      decisionsMade: [],
      allTopics: [],
      realtorAction: 'Invite the buyer household into the workspace to start capturing decisions.',
    };
  }

  const summaries = buildMemberSummaries(members);
  const decisionMakers = buildDecisionMakers(summaries);
  const ballHolder = buildBallHolder(summaries, comments);
  const obstacles = buildObstacles(summaries);
  const allTopics = buildTopics(summaries, comments);
  const unresolvedTopics = allTopics.filter((topic) => topic.status === 'open');
  const decisionsMade = allTopics.filter((topic) => topic.status === 'resolved');

  const topBlocker = unresolvedTopics.sort((a, b) => b.daysPending - a.daysPending)[0];
  const realtorAction = topBlocker
    ? `Follow up with ${topBlocker.nextResponder} on "${topBlocker.title}" — pending ${topBlocker.daysPending} day${topBlocker.daysPending === 1 ? '' : 's'}`
    : decisionsMade.length
      ? `Group has ${decisionsMade.length} agreement${decisionsMade.length === 1 ? '' : 's'} — advance toward offer conversation with ${firstName(decisionMakers[0]?.name)}`
      : `Prompt ${ballHolder.name} to respond in workspace before the next showing`;

  return {
    decisionMakers,
    ballHolder,
    unresolvedTopics,
    obstacles,
    decisionsMade,
    allTopics,
    realtorAction,
  };
}
