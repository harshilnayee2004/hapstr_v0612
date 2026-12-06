/** Deterministic network search — abstracted for future LLM integration */

const OUTSIDE_NETWORK_CREDITS = 25;

function normalizeQuery(q) {
  return (q || '').toLowerCase().trim();
}

function agentMatchesQuery(agent, query) {
  if (!query) return 0;
  const haystack = [
    agent.full_name,
    agent.brokerage,
    agent.markets,
    agent.specialties,
    agent.license_state,
    agent.email,
  ]
    .filter(Boolean)
    .join(' ')
    .toLowerCase();
  const terms = query.split(/\s+/).filter(Boolean);
  let score = 0;
  for (const term of terms) {
    if (haystack.includes(term)) score += 20;
  }
  if (agent.full_name?.toLowerCase().includes(query)) score += 40;
  if (agent.specialties?.toLowerCase().includes(query)) score += 15;
  if (agent.markets?.toLowerCase().includes(query)) score += 15;
  return Math.min(score, 100);
}

function buildAdjacency(connections) {
  const adj = new Map();
  for (const c of connections) {
    if (c.status !== 'active') continue;
    if (!adj.has(c.from_agent_id)) adj.set(c.from_agent_id, []);
    adj.get(c.from_agent_id).push({ to: c.to_agent_id, degree: c.degree, strength: c.strength || 1 });
    if (!adj.has(c.to_agent_id)) adj.set(c.to_agent_id, []);
    adj.get(c.to_agent_id).push({ to: c.from_agent_id, degree: c.degree, strength: c.strength || 1 });
  }
  return adj;
}

function findPaths(fromId, toId, adj, maxDepth = 3) {
  const paths = [];
  const queue = [[fromId]];

  while (queue.length > 0) {
    const path = queue.shift();
    const current = path[path.length - 1];
    if (current === toId && path.length > 1) {
      paths.push(path);
      continue;
    }
    if (path.length > maxDepth + 1) continue;
    const neighbors = adj.get(current) || [];
    for (const { to } of neighbors) {
      if (!path.includes(to)) queue.push([...path, to]);
    }
  }
  return paths;
}

function pathToNodes(path, agents, currentAgent) {
  return path.map((agentId, i) => {
    if (agentId === currentAgent.id) {
      return { agent_id: agentId, name: 'You', role: 'originator', degree: 0 };
    }
    const agent = agents.find((a) => a.id === agentId);
    const isTarget = i === path.length - 1;
    return {
      agent_id: agentId,
      name: agent?.full_name || 'Unknown',
      role: isTarget ? 'recipient' : 'connector',
      degree: i,
    };
  });
}

/**
 * Search network for matches given a query.
 * @returns {{ inNetwork: Array, outsideNetwork: Array }}
 */
export function searchNetwork({ query, currentAgent, agents, connections }) {
  if (!currentAgent) return { inNetwork: [], outsideNetwork: [] };

  const q = normalizeQuery(query);
  const adj = buildAdjacency(connections);
  const connectedIds = new Set();
  const directIds = new Set();

  for (const c of connections) {
    if (c.status !== 'active') continue;
    if (c.from_agent_id === currentAgent.id) {
      connectedIds.add(c.to_agent_id);
      if (c.degree === 1) directIds.add(c.to_agent_id);
    }
    if (c.to_agent_id === currentAgent.id) {
      connectedIds.add(c.from_agent_id);
      if (c.degree === 1) directIds.add(c.from_agent_id);
    }
  }

  const scored = agents
    .filter((a) => a.id !== currentAgent.id)
    .map((a) => ({ agent: a, match_score: agentMatchesQuery(a, q) }))
    .filter((x) => x.match_score > 0)
    .sort((a, b) => b.match_score - a.match_score);

  const inNetwork = [];
  const outsideNetwork = [];

  for (const { agent, match_score } of scored) {
    const paths = findPaths(currentAgent.id, agent.id, adj);
    const isConnected = connectedIds.has(agent.id) || paths.length > 0;

    if (isConnected && paths.length > 0) {
      const shortest = paths.sort((a, b) => a.length - b.length)[0];
      const network_level = shortest.length - 1;
      inNetwork.push({
        agent,
        match_score,
        network_level,
        path: pathToNodes(shortest, agents, currentAgent),
        credits_cost: 0,
        is_in_network: true,
      });
    } else {
      outsideNetwork.push({
        agent,
        match_score: Math.max(match_score - 10, 30),
        network_level: 4,
        path: [
          { agent_id: currentAgent.id, name: 'You', role: 'originator', degree: 0 },
          { agent_id: null, name: '—', role: 'gap', degree: 1 },
          { agent_id: agent.id, name: agent.full_name, role: 'recipient', degree: 2 },
        ],
        credits_cost: OUTSIDE_NETWORK_CREDITS,
        is_in_network: false,
      });
    }
  }

  return {
    inNetwork: inNetwork.slice(0, 5),
    outsideNetwork: outsideNetwork.slice(0, 5),
  };
}

export { OUTSIDE_NETWORK_CREDITS };
