/** Multi-vertical configuration for Referral Platform V2 */

export const REAL_ESTATE = {
  slug: 'real_estate',
  name: 'Real Estate',
  description: 'Buyer, seller, and investor referrals across residential and commercial markets.',
  active: true,
  opportunityTypes: ['buyer', 'seller', 'investor', 'rental'],
  terminology: {
    opportunity: 'Opportunity',
    opportunities: 'Opportunities',
    referral: 'Referral',
    referrals: 'Referrals',
    agent: 'Agent',
    agents: 'Agents',
    client: 'Client',
    outcome: 'Closed Deal',
    outcomes: 'Successful Outcomes',
    successFee: 'Success Fee',
    pipeline: 'Referral Pipeline',
    findSomeone: 'Find an Agent',
    property: 'Property',
    location: 'Market',
  },
  pipeline: [
    { key: 'new', label: 'New' },
    { key: 'matched', label: 'Matched' },
    { key: 'accepted', label: 'Accepted' },
    { key: 'contacted', label: 'Contacted' },
    { key: 'showing', label: 'Showing' },
    { key: 'offer', label: 'Offer' },
    { key: 'under_contract', label: 'Under Contract' },
    { key: 'closed', label: 'Closed' },
  ],
  outcomeLabels: {
    closed: 'Closed',
    cancelled: 'Cancelled',
    declined: 'Declined',
  },
};

export const RECRUITING = {
  slug: 'recruiting',
  name: 'Recruiting',
  description: 'Executive search, hiring referrals, and talent introductions.',
  active: false,
  opportunityTypes: ['executive', 'professional', 'technical', 'contract'],
  terminology: {
    opportunity: 'Opening',
    opportunities: 'Openings',
    referral: 'Introduction',
    referrals: 'Introductions',
    agent: 'Recruiter',
    agents: 'Recruiters',
    client: 'Candidate',
    outcome: 'Successful Hire',
    outcomes: 'Successful Hires',
    successFee: 'Success Fee',
    pipeline: 'Hiring Pipeline',
    findSomeone: 'Find a Recruiter',
    property: 'Role',
    location: 'Location',
  },
  pipeline: [
    { key: 'new', label: 'New' },
    { key: 'matched', label: 'Matched' },
    { key: 'accepted', label: 'Accepted' },
    { key: 'contacted', label: 'Contacted' },
    { key: 'showing', label: 'Interviewing' },
    { key: 'offer', label: 'Offer' },
    { key: 'under_contract', label: 'Offer Accepted' },
    { key: 'closed', label: 'Hired' },
  ],
  outcomeLabels: {
    closed: 'Hired',
    cancelled: 'Cancelled',
    declined: 'Declined',
  },
};

const VERTICALS = {
  real_estate: REAL_ESTATE,
  recruiting: RECRUITING,
};

export function getVertical(slug) {
  return VERTICALS[slug] || REAL_ESTATE;
}

export function listVerticals() {
  return Object.values(VERTICALS).filter((v) => v.active);
}

export function t(slug, key) {
  const vertical = getVertical(slug);
  return vertical.terminology[key] || REAL_ESTATE.terminology[key] || key;
}

export function getPipeline(slug) {
  return getVertical(slug).pipeline;
}
