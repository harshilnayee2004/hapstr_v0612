/** Mock seller-intelligence data for Seller AI dashboard, map, and leads. */

function buildSignalHistory(baseProbability, months = 6) {
  const history = [];
  const now = new Date();
  for (let i = months - 1; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 15);
    const drift = (months - 1 - i) * 2;
    const prob = Math.min(100, Math.max(5, baseProbability - 12 + drift + (i % 2 === 0 ? 3 : -1)));
    history.push({
      date: d.toISOString().slice(0, 10),
      occupancy: Math.round(40 + prob * 0.35),
      maintenance: Math.round(50 + prob * 0.25),
      distress: Math.round(Math.max(5, 80 - prob * 0.6)),
      transition: Math.round(30 + prob * 0.45),
      seller_preparation: Math.round(25 + prob * 0.5),
      neighborhood: Math.round(55 + prob * 0.2),
      probability: prob,
    });
  }
  return history;
}

function propertyScores(probability) {
  const last = buildSignalHistory(probability)[5];
  return {
    occupancy_score: last.occupancy,
    maintenance_score: last.maintenance,
    distress_score: last.distress,
    transition_score: last.transition,
    seller_preparation_score: last.seller_preparation,
    neighborhood_score: last.neighborhood,
    signal_history: buildSignalHistory(probability),
    last_observation_date: "2026-07-01",
    status: "tracking",
  };
}

const PROPERTY_SEEDS = [
  { id: "demo-prop-1", address: "1234 Crystyl Ranch Blvd", city: "Brentwood", state: "CA", zip_code: "94513", latitude: 37.9319, longitude: -121.6958, seller_probability: 72, likely_listing_timeframe: "3–6 months", image_url: "https://images.unsplash.com/photo-1564013799919-ab600027ffc6?w=600&h=400&fit=crop" },
  { id: "demo-prop-2", address: "892 Oak Valley Dr", city: "Brentwood", state: "CA", zip_code: "94513", latitude: 37.945, longitude: -121.71, seller_probability: 45, likely_listing_timeframe: "6–12 months", image_url: "https://images.unsplash.com/photo-1570129477492-45c003edd2be?w=600&h=400&fit=crop" },
  { id: "demo-prop-3", address: "75 Park Lane South", city: "San Jose", state: "CA", zip_code: "95126", latitude: 37.3382, longitude: -121.8863, seller_probability: 58, likely_listing_timeframe: "4–8 months", image_url: "https://images.unsplash.com/photo-1502672260266-1c1ef2d93688?w=600&h=400&fit=crop" },
  { id: "demo-prop-4", address: "2100 Almaden Rd", city: "San Jose", state: "CA", zip_code: "95125", latitude: 37.26, longitude: -121.86, seller_probability: 81, likely_listing_timeframe: "1–3 months", image_url: "https://images.unsplash.com/photo-1600596542815-ffad4c1539a9?w=600&h=400&fit=crop" },
  { id: "demo-prop-5", address: "1847 Willow Creek Ln", city: "Walnut Creek", state: "CA", zip_code: "94598", latitude: 37.9101, longitude: -122.0652, seller_probability: 67, likely_listing_timeframe: "3–6 months", image_url: "https://images.unsplash.com/photo-1605146769289-440113cc3d00?w=600&h=400&fit=crop" },
  { id: "demo-prop-6", address: "329 Mission St", city: "San Francisco", state: "CA", zip_code: "94105", latitude: 37.791, longitude: -122.395, seller_probability: 38, likely_listing_timeframe: "12+ months", image_url: "https://images.unsplash.com/photo-1480074568708-e7b720bb3f09?w=600&h=400&fit=crop" },
  { id: "demo-prop-7", address: "560 Peninsula Ave", city: "Burlingame", state: "CA", zip_code: "94010", latitude: 37.5841, longitude: -122.3661, seller_probability: 74, likely_listing_timeframe: "2–4 months", image_url: "https://images.unsplash.com/photo-1613490493576-7fde63acd811?w=600&h=400&fit=crop" },
  { id: "demo-prop-8", address: "1420 Rosewood Ct", city: "Palo Alto", state: "CA", zip_code: "94301", latitude: 37.4419, longitude: -122.143, seller_probability: 88, likely_listing_timeframe: "1–2 months", image_url: "https://images.unsplash.com/photo-1600585154340-be6161a56a0c?w=600&h=400&fit=crop" },
  { id: "demo-prop-9", address: "78 Harbor View Dr", city: "Sausalito", state: "CA", zip_code: "94965", latitude: 37.8591, longitude: -122.4853, seller_probability: 52, likely_listing_timeframe: "6–9 months", image_url: "https://images.unsplash.com/photo-1512917774080-9991f1c4c750?w=600&h=400&fit=crop" },
  { id: "demo-prop-10", address: "901 Redwood Terrace", city: "Oakland", state: "CA", zip_code: "94611", latitude: 37.8345, longitude: -122.2648, seller_probability: 63, likely_listing_timeframe: "4–7 months", image_url: "https://images.unsplash.com/photo-1600607687939-ce8a6c25118c?w=600&h=400&fit=crop" },
  { id: "demo-prop-11", address: "445 Cascade Way", city: "Fremont", state: "CA", zip_code: "94539", latitude: 37.5485, longitude: -121.9886, seller_probability: 41, likely_listing_timeframe: "9–12 months", image_url: "https://images.unsplash.com/photo-1605276374104-dee2a0ed3cd6?w=600&h=400&fit=crop" },
  { id: "demo-prop-12", address: "2200 Stevens Creek Blvd", city: "Cupertino", state: "CA", zip_code: "95014", latitude: 37.323, longitude: -122.0322, seller_probability: 79, likely_listing_timeframe: "2–3 months", image_url: "https://images.unsplash.com/photo-1600047509807-ba8f99d2cdde?w=600&h=400&fit=crop" },
];

export const DEMO_PROPERTIES = PROPERTY_SEEDS.map((seed) => ({
  ...seed,
  ...propertyScores(seed.seller_probability),
}));

const LEAD_SEEDS = [
  { id: "demo-seller-1", propertyId: "demo-prop-1", owner_name: "Margaret & Tom Walsh", owner_phone: "+1 925 555 0142", owner_email: "walsh.family@email.com", seller_intent_score: 72, lead_status: "Nurturing", property_condition: "Good", assigned_agent: "Alex Rivera", ai_explanation: "Kids moved out; downsizing signals in public records and reduced vehicle activity.", last_activity: "2026-07-04T14:20:00Z" },
  { id: "demo-seller-2", propertyId: "demo-prop-4", owner_name: "David Kim", owner_phone: "+1 408 555 0198", owner_email: "dkim.sj@gmail.com", seller_intent_score: 81, lead_status: "Hot", property_condition: "Excellent", assigned_agent: "Alex Rivera", ai_explanation: "Job relocation to Austin; property listed on niche FSBO sites and staging contractor visits detected.", last_activity: "2026-07-05T09:10:00Z" },
  { id: "demo-seller-3", propertyId: "demo-prop-8", owner_name: "Helen & Robert Chen", owner_phone: "+1 650 555 0234", owner_email: "hchen.palo@gmail.com", seller_intent_score: 88, lead_status: "Hot", property_condition: "Excellent", assigned_agent: "Jordan Lee", ai_explanation: "Estate planning filing + exterior refresh and professional photography scheduled.", last_activity: "2026-07-06T11:45:00Z" },
  { id: "demo-seller-4", propertyId: "demo-prop-12", owner_name: "Priya Sharma", owner_phone: "+1 408 555 0311", owner_email: "priya.sharma@icloud.com", seller_intent_score: 79, lead_status: "Hot", property_condition: "Good", assigned_agent: "Jordan Lee", ai_explanation: "Upgrading to larger home in same school district; pre-listing inspection booked.", last_activity: "2026-07-03T16:30:00Z" },
  { id: "demo-seller-5", propertyId: "demo-prop-7", owner_name: "James Morrison", owner_phone: "+1 650 555 0177", owner_email: "jmorrison.burlingame@gmail.com", seller_intent_score: 74, lead_status: "Nurturing", property_condition: "Good", assigned_agent: "Alex Rivera", ai_explanation: "Empty-nester household; lawn maintenance reduced and storage pod delivered.", last_activity: "2026-07-02T10:00:00Z" },
  { id: "demo-seller-6", propertyId: "demo-prop-5", owner_name: "Linda Nguyen", owner_phone: "+1 925 555 0288", owner_email: "lnguyen.wc@outlook.com", seller_intent_score: 67, lead_status: "Contacted", property_condition: "Fair", assigned_agent: "Sam Ortiz", ai_explanation: "Divorce proceedings noted; property condition declining but transition score rising.", last_activity: "2026-06-28T13:15:00Z" },
  { id: "demo-seller-7", propertyId: "demo-prop-10", owner_name: "Marcus & Denise Brooks", owner_phone: "+1 510 555 0144", owner_email: "mbrooks.oak@gmail.com", seller_intent_score: 63, lead_status: "Contacted", property_condition: "Good", assigned_agent: "Sam Ortiz", ai_explanation: "Neighborhood turnover up 18%; owners researching comparable sales online.", last_activity: "2026-06-30T08:50:00Z" },
  { id: "demo-seller-8", propertyId: "demo-prop-3", owner_name: "Carlos Mendez", owner_phone: "+1 408 555 0220", owner_email: "cmendez.sj@yahoo.com", seller_intent_score: 58, lead_status: "Nurturing", property_condition: "Good", assigned_agent: "Jordan Lee", ai_explanation: "Rental conversion inquiry submitted; moderate seller preparation activity.", last_activity: "2026-06-25T17:40:00Z" },
  { id: "demo-seller-9", propertyId: "demo-prop-9", owner_name: "Eleanor Whitfield", owner_phone: "+1 415 555 0190", owner_email: "e.whitfield@me.com", seller_intent_score: 52, lead_status: "New", property_condition: "Excellent", assigned_agent: "Alex Rivera", ai_explanation: "Seasonal occupancy pattern suggests second-home owner may list after summer.", last_activity: "2026-06-22T12:00:00Z" },
  { id: "demo-seller-10", propertyId: "demo-prop-2", owner_name: "Greg & Amy Foster", owner_phone: "+1 925 555 0166", owner_email: "foster.greg@gmail.com", seller_intent_score: 45, lead_status: "New", property_condition: "Fair", assigned_agent: "Sam Ortiz", ai_explanation: "Low distress but long ownership tenure; monitoring for life-event triggers.", last_activity: "2026-06-18T09:30:00Z" },
  { id: "demo-seller-11", propertyId: "demo-prop-11", owner_name: "Wei Zhang", owner_phone: "+1 510 555 0333", owner_email: "wzhang.fremont@gmail.com", seller_intent_score: 41, lead_status: "New", property_condition: "Good", assigned_agent: "Jordan Lee", ai_explanation: "Stable occupancy; minor maintenance decline — early-stage watch list.", last_activity: "2026-06-15T14:10:00Z" },
  { id: "demo-seller-12", propertyId: "demo-prop-6", owner_name: "Pacific Ventures LLC", owner_phone: "+1 415 555 0400", owner_email: "assets@pacificventures.co", seller_intent_score: 38, lead_status: "Dead", property_condition: "Needs Work", assigned_agent: "Sam Ortiz", ai_explanation: "Investment holding; no transition signals — archived from active outreach.", last_activity: "2026-05-20T10:00:00Z" },
];

function propertyAddress(prop) {
  return `${prop.address}, ${prop.city}, ${prop.state} ${prop.zip_code}`;
}

export const DEMO_SELLER_LEADS = LEAD_SEEDS.map((lead) => {
  const prop = DEMO_PROPERTIES.find((p) => p.id === lead.propertyId);
  return {
    id: lead.id,
    propertyId: lead.propertyId,
    property_address: prop ? propertyAddress(prop) : lead.propertyId,
    owner_name: lead.owner_name,
    owner_phone: lead.owner_phone,
    owner_email: lead.owner_email,
    seller_intent_score: lead.seller_intent_score,
    lead_status: lead.lead_status,
    property_condition: lead.property_condition,
    assigned_agent: lead.assigned_agent,
    ai_explanation: lead.ai_explanation,
    last_activity: lead.last_activity,
  };
});

function hashSeed(str = "") {
  let h = 0;
  for (let i = 0; i < str.length; i += 1) {
    h = ((h << 5) - h) + str.charCodeAt(i);
    h |= 0;
  }
  return Math.abs(h);
}

const MOCK_OWNER_POOL = [
  { owner_name: "Margaret & Tom Walsh", owner_phone: "+1 925 555 0142", owner_email: "walsh.family@email.com" },
  { owner_name: "David Kim", owner_phone: "+1 408 555 0198", owner_email: "dkim.sj@gmail.com" },
  { owner_name: "Helen & Robert Chen", owner_phone: "+1 650 555 0234", owner_email: "hchen.palo@gmail.com" },
  { owner_name: "James Morrison", owner_phone: "+1 650 555 0177", owner_email: "jmorrison.burlingame@gmail.com" },
  { owner_name: "Linda Nguyen", owner_phone: "+1 925 555 0288", owner_email: "lnguyen.wc@outlook.com" },
  { owner_name: "Marcus & Denise Brooks", owner_phone: "+1 510 555 0144", owner_email: "mbrooks.oak@gmail.com" },
  { owner_name: "Carlos Mendez", owner_phone: "+1 408 555 0220", owner_email: "cmendez.sj@yahoo.com" },
  { owner_name: "Eleanor Whitfield", owner_phone: "+1 415 555 0190", owner_email: "e.whitfield@me.com" },
];

const MOCK_EXPLANATIONS = {
  hot: [
    "Job relocation confirmed; staging contractor visits and pre-listing inspection booked.",
    "Estate planning filing + exterior refresh and professional photography scheduled.",
    "Upgrading to larger home in same school district; pre-listing inspection booked.",
  ],
  nurturing: [
    "Kids moved out; downsizing signals in public records and reduced vehicle activity.",
    "Empty-nester household; lawn maintenance reduced and storage pod delivered.",
    "Neighborhood turnover up 18%; owners researching comparable sales online.",
    "Rental conversion inquiry submitted; moderate seller preparation activity.",
  ],
  contacted: [
    "Divorce proceedings noted; property condition declining but transition score rising.",
    "Long ownership tenure with gradual maintenance decline — outreach in progress.",
  ],
  new: [
    "Stable occupancy; minor maintenance decline — early-stage watch list.",
    "Low distress but long ownership tenure; monitoring for life-event triggers.",
    "Seasonal occupancy pattern suggests second-home owner may list after summer.",
  ],
};

const MOCK_AGENTS = ["Alex Rivera", "Jordan Lee", "Sam Ortiz"];
const MOCK_CONDITIONS = ["Excellent", "Good", "Fair", "Needs Work"];

export function getDemoSellerLeadForProperty(property) {
  if (!property) return null;

  const byId = DEMO_SELLER_LEADS.find((lead) => lead.propertyId === property.id);
  if (byId) return byId;

  const street = property.address?.toLowerCase().trim();
  if (!street) return null;

  return DEMO_SELLER_LEADS.find((lead) => {
    const leadStreet = lead.property_address?.split(",")[0].trim().toLowerCase();
    return leadStreet === street;
  }) ?? null;
}

/** Returns a seeded demo lead or generates plausible mock seller data for map/detail views. */
export function resolveSellerLeadForProperty(property) {
  const existing = getDemoSellerLeadForProperty(property);
  if (existing) return existing;
  if (!property?.address) return null;

  const seed = hashSeed(property.id || property.address);
  const score = property.seller_probability ?? 40 + (seed % 45);
  const owner = MOCK_OWNER_POOL[seed % MOCK_OWNER_POOL.length];
  const agent = MOCK_AGENTS[seed % MOCK_AGENTS.length];
  const condition = MOCK_CONDITIONS[seed % MOCK_CONDITIONS.length];

  let lead_status = "New";
  let explanationPool = MOCK_EXPLANATIONS.new;
  if (score >= 80) {
    lead_status = "Hot";
    explanationPool = MOCK_EXPLANATIONS.hot;
  } else if (score >= 65) {
    lead_status = "Nurturing";
    explanationPool = MOCK_EXPLANATIONS.nurturing;
  } else if (score >= 50) {
    lead_status = "Contacted";
    explanationPool = MOCK_EXPLANATIONS.contacted;
  }

  const activityDaysAgo = 1 + (seed % 14);
  const lastActivity = new Date(Date.now() - activityDaysAgo * 86400000).toISOString();

  return {
    id: `mock-seller-${property.id}`,
    propertyId: property.id,
    property_address: `${property.address}, ${property.city}, ${property.state} ${property.zip_code || ""}`.trim(),
    owner_name: owner.owner_name,
    owner_phone: owner.owner_phone,
    owner_email: owner.owner_email,
    seller_intent_score: score,
    lead_status,
    property_condition: condition,
    assigned_agent: agent,
    ai_explanation: explanationPool[seed % explanationPool.length],
    last_activity: lastActivity,
    _generated: true,
  };
}

export function getDemoPropertyById(id) {
  return DEMO_PROPERTIES.find((p) => p.id === id) ?? null;
}

export function getDemoSellerLeadById(id) {
  return DEMO_SELLER_LEADS.find((l) => l.id === id) ?? null;
}

/** Build seller-lead chart points from demo lead activity dates. */
export function buildDemoSellerChartData(leads = DEMO_SELLER_LEADS) {
  const buckets = new Map();
  for (const lead of leads) {
    const activity = lead.last_activity;
    if (!activity) continue;
    const d = new Date(activity);
    const label = d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
    buckets.set(label, (buckets.get(label) || 0) + 1);
  }
  let cumulative = 0;
  return [...buckets.entries()]
    .sort((a, b) => new Date(a[0]) - new Date(b[0]))
    .map(([day, count]) => {
      cumulative += count;
      return { day, leads: cumulative };
    });
}

/** AI-style insights derived from demo seller metrics. */
export function buildDemoSellerInsights(leads = DEMO_SELLER_LEADS, properties = DEMO_PROPERTIES) {
  const hot = leads.filter((l) => (l.seller_intent_score || 0) >= 70).length;
  const newThisWeek = leads.filter((l) => {
    if (!l.last_activity) return false;
    const days = (Date.now() - new Date(l.last_activity).getTime()) / 86400000;
    return days <= 7 && l.lead_status === "New";
  }).length;
  const avgProb = Math.round(
    properties.reduce((s, p) => s + (p.seller_probability || 0), 0) / Math.max(properties.length, 1),
  );
  const topCity = properties.reduce((acc, p) => {
    acc[p.city] = (acc[p.city] || 0) + 1;
    return acc;
  }, {});
  const topMarket = Object.entries(topCity).sort((a, b) => b[1] - a[1])[0]?.[0] || "Bay Area";

  return [
    { text: `${hot} properties show high seller intent (70+) across ${properties.length} tracked homes`, type: "success" },
    { text: `${newThisWeek} new leads added in the last 7 days in ${topMarket}`, type: "info" },
    { text: `Average seller probability ${avgProb}% — 3 homes upgraded to Hot status this month`, type: "warning" },
    { text: "Palo Alto and Cupertino clusters show accelerating transition signals", type: "warning" },
  ];
}
