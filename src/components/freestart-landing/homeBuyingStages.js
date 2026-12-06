import { DEMO_OPEN_HOUSE_PATH } from '@/lib/openHouseCtaTracking';

export const HOME_BUYING_STAGES = [
  {
    name: 'Browse', title: 'Know what matters from day one.',
    copy: 'Bring each home’s preliminary title report, inspection reports, and disclosures into one folder. AI helps identify critical issues early, so buyers know what deserves a closer look.',
    image: '/images/product/folder.webp', alt: 'A home folder with property details',
    label: 'Start my home folder', to: DEMO_OPEN_HOUSE_PATH,
  },
  {
    name: 'Visit', title: 'See it for yourself. Keep the evidence.',
    copy: 'An AI-generated checklist turns report findings into things to check during your visit. See the details with your own eyes, then capture videos, photos, and notes in the home’s folder.',
    image: '/images/product/camera.webp', alt: 'A camera view for capturing a home visit',
    label: 'Start a tour', to: DEMO_OPEN_HOUSE_PATH,
  },
  {
    name: 'Compare', title: 'Understand repairs before deciding.',
    copy: 'Invite your inspectors to the home’s folder to review your videos and notes. Ask them for repair-cost estimates, then compare homes with a clearer picture of the work and costs ahead.',
    image: '/images/product/keep.webp', alt: 'A saved home photo with a pinned question',
    label: 'Compare homes', to: '/my-properties/compare',
  },
  {
    name: 'Offers', title: 'Build an offer around what matters to you.',
    copy: 'AI-assisted offer drafts bring together your requirements, previous reports, videos, and notes. Use the findings to inform suggested terms and repair requests, then review the draft with your agent before submitting.',
    image: '/images/product/folder.webp', alt: 'An organized home folder for reviewing an offer',
    label: 'Review my home folders', to: '/my-properties/dashboard',
  },
];