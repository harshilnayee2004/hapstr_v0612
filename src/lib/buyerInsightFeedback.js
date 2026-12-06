const sessionStore = new Map();

function storageKey(leadId, showcaseId) {
  return `${leadId}::${showcaseId || 'general'}`;
}

export function emptyInsightFeedback() {
  return { manualNotes: '', corrections: {} };
}

function parseLeadFeedbackBlob(leadRecord) {
  if (!leadRecord?.listing_insight_feedback) return {};
  try {
    const raw = leadRecord.listing_insight_feedback;
    return typeof raw === 'string' ? JSON.parse(raw) : raw;
  } catch {
    return {};
  }
}

export function getBuyerInsightFeedback(leadId, showcaseId, leadRecord = null) {
  const key = storageKey(leadId, showcaseId);
  if (sessionStore.has(key)) return sessionStore.get(key);

  const blob = parseLeadFeedbackBlob(leadRecord);
  const scoped = blob[showcaseId] || emptyInsightFeedback();
  sessionStore.set(key, scoped);
  return scoped;
}

export function saveBuyerInsightFeedback(leadId, showcaseId, feedback) {
  sessionStore.set(storageKey(leadId, showcaseId), feedback);
  return feedback;
}

export function buildLeadFeedbackPayload(leadRecord, showcaseId, feedback) {
  const blob = parseLeadFeedbackBlob(leadRecord);
  return {
    ...blob,
    [showcaseId]: feedback,
  };
}

export function correctionKey(type, text) {
  return `${type}::${text}`;
}

const familySessionStore = new Map();

function familyStorageKey(familyGroupId, showcaseId) {
  return `family::${familyGroupId}::${showcaseId || 'general'}`;
}

export function familyFeedbackScope(showcaseId) {
  return `family_${showcaseId}`;
}

export function getFamilyGroupFeedback(familyGroupId, showcaseId, primaryLead = null) {
  const key = familyStorageKey(familyGroupId, showcaseId);
  if (familySessionStore.has(key)) return familySessionStore.get(key);

  const blob = parseLeadFeedbackBlob(primaryLead);
  const scoped = blob[familyFeedbackScope(showcaseId)] || emptyInsightFeedback();
  familySessionStore.set(key, scoped);
  return scoped;
}

export function saveFamilyGroupFeedback(familyGroupId, showcaseId, feedback) {
  familySessionStore.set(familyStorageKey(familyGroupId, showcaseId), feedback);
  return feedback;
}

export function buildFamilyFeedbackPayload(primaryLead, showcaseId, feedback) {
  const blob = parseLeadFeedbackBlob(primaryLead);
  return {
    ...blob,
    [familyFeedbackScope(showcaseId)]: feedback,
  };
}

export function parseSummaryBullets(text) {
  if (!text) return [];
  return text
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => line.replace(/^[-•*]\s*/, ''));
}
