/** Strategy metadata for the HapSTR Move experiment. */

export const STRATEGY_LABELS = {
  seller_incentives: 'Seller Incentives',
  lower_price: 'Lower Price',
  expand_search: 'Expand Search',
  flexible_terms: 'Flexible Terms',
  seller_financing: 'Seller Financing',
  assumable_mortgage: 'Assumable Mortgage',
  other_ways: 'Other Ways',
  monthly_fit: 'Monthly Payment Fit',
};

export const STRATEGIES = [
  {
    id: 'seller_incentives',
    label: 'Seller Incentives',
    desc: "I'm open to homes where the seller may offer eligible incentives that could help with closing costs or a rate buydown.",
  },
  {
    id: 'lower_price',
    label: 'Lower Purchase Price',
    desc: "I'm willing to consider a less expensive home if it makes my monthly payment more comfortable.",
  },
  {
    id: 'expand_search',
    label: 'Expand My Home Search',
    desc: "I'm willing to consider homes outside my original target if they fit my finances better.",
  },
  {
    id: 'flexible_terms',
    label: 'Flexible Transaction Terms',
    desc: "I'm open to different closing dates or other transaction terms if they make the move easier.",
  },
  {
    id: 'seller_financing',
    label: 'Seller Financing',
    desc: 'The seller finances some or all of the purchase instead of a traditional lender.',
  },
  {
    id: 'assumable_mortgage',
    label: 'Assumable Mortgage',
    desc: 'The buyer may take over an existing mortgage if the loan allows it.',
  },
  {
    id: 'other_ways',
    label: 'Show Me Other Ways',
    desc: "I'm open to exploring other options I may not have considered.",
  },
];

/** Mock listings for the V1 validation. Designed to be replaced by real listing data later. */
export const MOCK_LISTINGS = [
  {
    id: 'home_001',
    price: 1180000,
    location: 'San Francisco, CA',
    beds: 3,
    baths: 2,
    sqft: 1650,
    photo: 'https://images.unsplash.com/photo-1568605114967-8130f3a36994?auto=format&fit=crop&w=800&q=60',
    strategies: ['lower_price'],
    why: 'Lower purchase price brings this home closer to your comfortable monthly payment.',
  },
  {
    id: 'home_002',
    price: 1250000,
    location: 'San Francisco, CA',
    beds: 4,
    baths: 2,
    sqft: 1850,
    photo: 'https://images.unsplash.com/photo-1564013799919-ab600027ffc6?auto=format&fit=crop&w=800&q=60',
    strategies: ['seller_incentives'],
    why: 'This home may be more compatible with the seller-incentive option you selected.',
  },
  {
    id: 'home_003',
    price: 1090000,
    location: 'Daly City, CA',
    beds: 3,
    baths: 2,
    sqft: 1500,
    photo: 'https://images.unsplash.com/photo-1512917774080-9991f1c4c750?auto=format&fit=crop&w=800&q=60',
    strategies: ['lower_price', 'expand_search'],
    why: 'A lower-priced home just outside your target area, improving monthly affordability.',
  },
  {
    id: 'home_004',
    price: 1320000,
    location: 'San Francisco, CA',
    beds: 3,
    baths: 2,
    sqft: 1700,
    photo: 'https://images.unsplash.com/photo-1600596542815-ffad4c1539a9?auto=format&fit=crop&w=800&q=60',
    strategies: ['flexible_terms'],
    why: 'Flexible transaction terms could make this home easier to move into.',
  },
  {
    id: 'home_005',
    price: 1145000,
    location: 'Oakland, CA',
    beds: 3,
    baths: 2,
    sqft: 1600,
    photo: 'https://images.unsplash.com/photo-1583608205776-bfd35f0d9f83?auto=format&fit=crop&w=800&q=60',
    strategies: ['lower_price', 'flexible_terms'],
    why: 'A balanced price with flexible terms that could ease your move.',
  },
  {
    id: 'home_006',
    price: 1280000,
    location: 'San Francisco, CA',
    beds: 4,
    baths: 3,
    sqft: 2000,
    photo: 'https://images.unsplash.com/photo-1613490493576-7fde63acd811?auto=format&fit=crop&w=800&q=60',
    strategies: ['seller_incentives', 'other_ways'],
    why: 'A seller-incentive-compatible listing worth exploring as an alternative structure.',
  },
];