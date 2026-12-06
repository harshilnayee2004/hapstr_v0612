/**
 * Live LLM person search via Base44 InvokeLLM + internet context.
 * Goal: answer “who is the right real person?” — not keyword match on sample data.
 */

import { base44 } from '@/api/base44Client';
import { searchNetwork, OUTSIDE_NETWORK_CREDITS } from '@/services/networkSearch';

const PERSON_RESULT_SCHEMA = {
  type: 'object',
  properties: {
    query_interpretation: {
      type: 'string',
      description: 'One sentence: what the user is looking for',
    },
    people: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          full_name: { type: 'string' },
          title: { type: 'string' },
          company: { type: 'string', description: 'Brokerage, firm, or employer' },
          location: { type: 'string' },
          markets: { type: 'string', description: 'Comma-separated markets / cities' },
          specialties: { type: 'string', description: 'Comma-separated specialties' },
          email: { type: 'string' },
          phone: { type: 'string' },
          license_number: { type: 'string', description: 'Real-estate license number if published' },
          license_state: { type: 'string', description: 'License state / province' },
          mls_id: { type: 'string', description: 'MLS agent ID if published' },
          mls_board: { type: 'string', description: 'MLS board name if known' },
          profile_url: {
            type: 'string',
            description: 'Public profile, LinkedIn, brokerage bio, or firm page URL',
          },
          why_match: {
            type: 'string',
            description: '1-2 sentences on why this person fits the query',
          },
          confidence: {
            type: 'number',
            description: '0-100 confidence this is a real, relevant person',
          },
          evidence: {
            type: 'array',
            items: { type: 'string' },
            description: 'Short evidence snippets or source notes from the web',
          },
          matched_agent_id: {
            type: 'string',
            description: 'Id from known_agents if this is the same person; empty string if none',
          },
        },
        required: ['full_name', 'why_match', 'confidence'],
      },
    },
    search_notes: {
      type: 'string',
      description: 'Caveats: unverified identity, thin results, name ambiguity, etc.',
    },
  },
  required: ['query_interpretation', 'people'],
};

function compactAgent(agent) {
  return {
    id: agent.id,
    full_name: agent.full_name,
    brokerage: agent.brokerage,
    markets: agent.markets,
    specialties: agent.specialties,
    email: agent.email,
    license_state: agent.license_state,
  };
}

function buildPrompt({ query, verticalLabel, currentAgent, knownAgents }) {
  const known = knownAgents.slice(0, 40).map(compactAgent);
  return `You are a professional network researcher for a referral marketplace (${verticalLabel}).

User query: "${query}"

Searcher:
- Name: ${currentAgent?.full_name || 'Unknown'}
- Markets: ${currentAgent?.markets || 'n/a'}
- Brokerage: ${currentAgent?.brokerage || 'n/a'}

Known agents already on this platform (JSON). If a web person is clearly the same as one of these, set matched_agent_id to that id:
${JSON.stringify(known)}

Tasks:
1. Use live web context to find REAL people who match the query (licensed agents, recruiters, specialists, etc.).
2. Prefer people with verifiable public presence (brokerage site, LinkedIn, license directories, news).
3. Return 3–8 strong candidates. Do NOT invent people. If unsure, lower confidence and say so in evidence/search_notes.
4. If the query is a specific named person, prioritize identity resolution for that name.
5. If the query is a role/market (e.g. "Austin investment specialist"), return real practitioners who fit.
6. Map to known_agents when obviously the same person; otherwise matched_agent_id = null.

Return structured JSON only.`;
}

/**
 * Call Base44 InvokeLLM with internet context.
 * Throws on auth/network/API failure so the UI can fall back.
 */
export async function invokeLivePersonSearch({
  query,
  verticalLabel = 'Real Estate',
  currentAgent,
  knownAgents = [],
}) {
  const prompt = buildPrompt({ query, verticalLabel, currentAgent, knownAgents });

  const raw = await base44.integrations.Core.InvokeLLM({
    prompt,
    add_context_from_internet: true,
    response_json_schema: PERSON_RESULT_SCHEMA,
  });

  // SDK may return object or JSON string depending on runtime
  const parsed = typeof raw === 'string' ? JSON.parse(raw) : raw;
  if (!parsed || !Array.isArray(parsed.people)) {
    throw new Error('LLM returned an unexpected person-search payload');
  }
  return parsed;
}

function agentFromLlmPerson(person, idx) {
  return {
    id: person.matched_agent_id || `web-person-${idx}-${Date.now().toString(36)}`,
    full_name: person.full_name,
    brokerage: person.company || '—',
    markets: person.markets || person.location || '',
    specialties: person.specialties || person.title || '',
    email: person.email || '',
    phone: person.phone || '',
    profile_url: person.profile_url || '',
    why_match: person.why_match,
    evidence: person.evidence || [],
    source: person.matched_agent_id ? 'network+web' : 'web',
    is_web_result: !person.matched_agent_id,
  };
}

/**
 * Run live LLM search, then attach network paths when the person maps to a known agent.
 * Falls back to deterministic networkSearch if InvokeLLM fails.
 */
export async function searchPeopleWithLlm({
  query,
  currentAgent,
  agents,
  connections,
  verticalLabel,
}) {
  let llm;
  let llmError = null;

  try {
    llm = await invokeLivePersonSearch({
      query,
      verticalLabel,
      currentAgent,
      knownAgents: agents,
    });
  } catch (err) {
    llmError = err?.message || String(err);
    const fallback = searchNetwork({ query, currentAgent, agents, connections });
    return {
      ...fallback,
      source: 'local_fallback',
      llm_error: llmError,
      query_interpretation: null,
      search_notes:
        'Live AI person search failed (often requires a real Base44 login). Showing local network keyword matches instead.',
    };
  }

  const byId = new Map(agents.map((a) => [a.id, a]));
  const network = searchNetwork({ query, currentAgent, agents, connections });
  const pathByAgentId = new Map();
  for (const m of [...(network.inNetwork || []), ...(network.outsideNetwork || [])]) {
    pathByAgentId.set(m.agent.id, m);
  }

  const inNetwork = [];
  const outsideNetwork = [];

  llm.people.forEach((person, idx) => {
    const confidence = Math.max(0, Math.min(100, Number(person.confidence) || 0));
    if (confidence < 35) return;

    const known = person.matched_agent_id ? byId.get(person.matched_agent_id) : null;
    const networkHit = known ? pathByAgentId.get(known.id) : null;
    const agent = known
      ? {
          ...known,
          why_match: person.why_match,
          evidence: person.evidence || [],
          profile_url: person.profile_url || '',
          source: 'network+web',
          is_web_result: false,
        }
      : agentFromLlmPerson(person, idx);

    const entry = {
      agent,
      match_score: confidence,
      why_match: person.why_match,
      evidence: person.evidence || [],
      profile_url: person.profile_url || '',
      network_level: networkHit?.network_level ?? 4,
      path:
        networkHit?.path ||
        [
          { agent_id: currentAgent?.id, name: 'You', role: 'originator', degree: 0 },
          { agent_id: null, name: 'Web', role: 'gap', degree: 1 },
          { agent_id: agent.id, name: agent.full_name, role: 'recipient', degree: 2 },
        ],
      credits_cost: networkHit?.is_in_network ? 0 : OUTSIDE_NETWORK_CREDITS,
      is_in_network: Boolean(networkHit?.is_in_network),
    };

    if (entry.is_in_network) inNetwork.push(entry);
    else outsideNetwork.push(entry);
  });

  // If LLM found nothing usable, keep local network hits so the UI isn't empty
  if (inNetwork.length === 0 && outsideNetwork.length === 0) {
    return {
      ...network,
      source: 'llm_empty_with_local',
      llm_error: null,
      query_interpretation: llm.query_interpretation,
      search_notes:
        llm.search_notes ||
        'Live AI search returned no high-confidence people; showing local network matches.',
    };
  }

  inNetwork.sort((a, b) => b.match_score - a.match_score);
  outsideNetwork.sort((a, b) => b.match_score - a.match_score);

  return {
    inNetwork: inNetwork.slice(0, 8),
    outsideNetwork: outsideNetwork.slice(0, 8),
    source: 'llm_live',
    llm_error: null,
    query_interpretation: llm.query_interpretation,
    search_notes: llm.search_notes || '',
  };
}

export { OUTSIDE_NETWORK_CREDITS };
