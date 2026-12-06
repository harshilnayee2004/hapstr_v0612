import { base44 } from '@/api/base44Client';

function feedbackError(err, fallback = 'Request failed') {
  const status = err?.response?.status;
  const message = err?.response?.data?.error || err?.message || fallback;
  const wrapped = new Error(message);
  wrapped.status = status;
  return wrapped;
}

async function invoke(name, payload = {}) {
  try {
    const res = await base44.functions.invoke(name, payload);
    return res.data;
  } catch (err) {
    const wrapped = feedbackError(err, `Failed to call ${name}`);
    wrapped.response = err?.response;
    throw wrapped;
  }
}

export async function submitFeedback(payload) {
  return invoke('feedback/submit', payload);
}

/**
 * Auto-file a bug ticket when the app crashes, so issues surface even if the
 * user just walks away instead of reporting it themselves.
 */
export async function reportCrash({ error, componentStack, pagePath, portal, user }) {
  const message = [
    `Automatic crash report on ${pagePath || 'unknown page'}`,
    '',
    error?.message || String(error),
    componentStack ? `\nComponent stack:\n${componentStack}` : '',
  ].filter(Boolean).join('\n');

  return submitFeedback({
    user_name: user?.full_name || 'Anonymous user',
    user_email: user?.email || 'crash-reports@hapstr.app',
    category: 'bug',
    subject: 'Auto-detected app crash',
    message,
    portal,
    page_path: pagePath,
  });
}

export async function listMyFeedback() {
  return invoke('feedback/listMine');
}

export async function markFeedbackRead(feedbackId) {
  return invoke('feedback/markRead', { feedback_id: feedbackId });
}

export async function listAllFeedback({ status = 'all', limit = 200 } = {}) {
  return invoke('feedback/listAll', { status, limit });
}

export async function generateAiFeedbackReply(feedbackId) {
  return invoke('feedback/generateAiReply', { feedback_id: feedbackId });
}

export async function approveFeedbackReply(replyId, content) {
  return invoke('feedback/approveReply', { reply_id: replyId, content });
}

export async function sendFeedbackReply(feedbackId, content) {
  return invoke('feedback/sendReply', { feedback_id: feedbackId, content });
}

export async function discardFeedbackReply(replyId) {
  return invoke('feedback/discardReply', { reply_id: replyId });
}

export async function updateFeedbackStatus(feedbackId, status) {
  return invoke('feedback/updateStatus', { feedback_id: feedbackId, status });
}