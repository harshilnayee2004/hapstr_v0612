export const FEEDBACK_CATEGORIES = [
  { value: 'bug', label: 'Bug report' },
  { value: 'workflow', label: 'Workflow question' },
  { value: 'feature_add', label: 'Request a feature' },
  { value: 'feature_remove', label: 'Remove a feature' },
  { value: 'general', label: 'General question' },
];

export const FEEDBACK_STATUSES = [
  { value: 'open', label: 'Open' },
  { value: 'in_progress', label: 'In progress' },
  { value: 'resolved', label: 'Resolved' },
  { value: 'closed', label: 'Closed' },
];

export function feedbackCategoryLabel(value) {
  return FEEDBACK_CATEGORIES.find((c) => c.value === value)?.label || value;
}

export function feedbackStatusLabel(value) {
  return FEEDBACK_STATUSES.find((s) => s.value === value)?.label || value;
}

export function detectFeedbackPortal(pathname = '') {
  if (pathname.startsWith('/my-properties')) return 'buyer';
  if (pathname.startsWith('/admin')) return 'realtor';
  if (pathname.startsWith('/app')) return 'realtor';
  if (pathname.startsWith('/workspace') || pathname.startsWith('/view')) return 'public';
  return 'public';
}

export function feedbackPortalLabel(portal) {
  const labels = {
    realtor: 'Realtor',
    buyer: 'Buyer',
    seller: 'Seller AI',
    public: 'Public',
    demo: 'Demo',
  };
  return labels[portal] || portal;
}