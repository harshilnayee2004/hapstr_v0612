const DAY_MS = 24 * 60 * 60 * 1000;

export function formatFileSize(kb) {
  const value = Number(kb);
  if (!Number.isFinite(value) || value <= 0) return '';
  if (value >= 1024) return `${(value / 1024).toFixed(value >= 10 * 1024 ? 0 : 1)} MB`;
  return `${Math.round(value)} KB`;
}

export function formatPages(pages) {
  const value = Number(pages);
  if (!Number.isFinite(value) || value <= 0) return '';
  return value === 1 ? '1 page' : `${value} pages`;
}

export function initials(name) {
  const parts = String(name || '')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

function startOfDay(ms) {
  const d = new Date(ms);
  d.setHours(0, 0, 0, 0);
  return d.getTime();
}

function clock(time) {
  return new Date(time)
    .toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })
    .toLowerCase();
}

/** "Today, 2:24 pm", "Yesterday, 11:30 am", or "Nov 18, 9:02 am". */
export function formatEventTime(iso, now = Date.now()) {
  const time = new Date(iso).getTime();
  if (!Number.isFinite(time)) return '';
  const days = Math.round((startOfDay(now) - startOfDay(time)) / DAY_MS);
  if (days <= 0) return `Today, ${clock(time)}`;
  if (days === 1) return `Yesterday, ${clock(time)}`;
  const date = new Date(time).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  return `${date}, ${clock(time)}`;
}

export const ALLOWED_EXTENSIONS = ['pdf', 'doc', 'docx', 'png', 'jpg', 'jpeg'];
export const MAX_FILE_MB = 50;

/** Split picked or dropped files into ones we accept and ones we turn away (with a reason). */
export function validateFiles(files = [], { maxMb = MAX_FILE_MB } = {}) {
  const accepted = [];
  const rejected = [];
  for (const file of files) {
    const ext = String(file.name || '').split('.').pop().toLowerCase();
    if (!ALLOWED_EXTENSIONS.includes(ext)) {
      rejected.push({ name: file.name, reason: 'Use a PDF, Word document, or image.' });
    } else if (!file.size) {
      rejected.push({ name: file.name, reason: 'The file is empty.' });
    } else if (file.size > maxMb * 1024 * 1024) {
      rejected.push({ name: file.name, reason: `Files can be up to ${maxMb} MB.` });
    } else {
      accepted.push(file);
    }
  }
  return { accepted, rejected };
}

/** Best-guess category from a file name, so uploads do not all land under "Other". */
export function guessCategory(fileName = '') {
  const name = fileName.toLowerCase();
  if (/lead|paint/.test(name)) return 'lead_paint';
  if (/inspect/.test(name)) return 'inspection';
  if (/\bhoa\b|homeowner|association|covenant|cc&?rs?/.test(name)) return 'hoa';
  if (/survey|title|plat|boundary/.test(name)) return 'survey_title';
  if (/disclos|seller|spd/.test(name)) return 'seller_disclosure';
  return 'other';
}

const GROUP_WINDOW_MS = 30 * 60 * 1000;

/**
 * Newest-first activity rows. Document views by the same person within 30
 * minutes of each other collapse into one row ("Pat viewed 6 documents").
 */
export function groupActivity(events = [], documentsById = {}) {
  const sorted = [...events].sort((a, b) => new Date(b.at) - new Date(a.at));
  const groups = [];

  for (const event of sorted) {
    const last = groups[groups.length - 1];
    const canMerge =
      last &&
      event.action === 'viewed_document' &&
      last.action === 'viewed_document' &&
      last.viewerKey === event.viewerKey &&
      new Date(last.oldestAt).getTime() - new Date(event.at).getTime() <= GROUP_WINDOW_MS;
    if (canMerge) {
      last.documentIds.push(event.documentId);
      last.oldestAt = event.at;
      continue;
    }
    groups.push({
      action: event.action,
      viewerKey: event.viewerKey,
      viewerName: event.viewerName,
      at: event.at,
      oldestAt: event.at,
      documentIds: event.documentId ? [event.documentId] : [],
      event,
    });
  }

  return groups.map((group) => {
    const base = describeEvent(group.event, documentsById);
    if (group.action === 'viewed_document' && group.documentIds.length > 1) {
      const name = group.viewerName || 'Someone';
      const titles = group.documentIds.map((id) => documentsById[id]?.title).filter(Boolean);
      return {
        kind: 'views',
        text: `${name} viewed ${group.documentIds.length} documents`,
        detail: titles.join(', '),
        at: group.at,
      };
    }
    return { kind: base.kind, text: base.text, detail: '', at: group.at };
  });
}

/** Plain-language sentence for an activity row. */
export function describeEvent(event, documentsById = {}) {
  const name = event?.viewerName || 'Someone';
  const docTitle = documentsById[event?.documentId]?.title;
  switch (event?.action) {
    case 'opened_package':
      return { kind: 'views', text: `${name} opened the package` };
    case 'viewed_document':
      return { kind: 'views', text: docTitle ? `${name} viewed ${docTitle}` : `${name} viewed a document` };
    case 'downloaded_document':
      return { kind: 'downloads', text: docTitle ? `${name} downloaded ${docTitle}` : `${name} downloaded a document` };
    case 'shared_inspection_report':
      return { kind: 'inspections', text: `${name} shared their inspection report with you` };
    default:
      return { kind: 'views', text: `${name} was active` };
  }
}
