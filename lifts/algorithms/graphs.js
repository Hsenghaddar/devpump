// Graph traversal and shortest paths with recorded steps.

/** Parse "A-B 4" (undirected) or "A->B 4" (directed) per line; weight defaults to 1. */
export function parseGraph(text) {
  const edges = [];
  const nodes = new Set();
  let directed = false;
  for (const [i, raw] of text.split("\n").entries()) {
    const line = raw.trim();
    if (!line) continue;
    const m = line.match(/^(\w{1,3})\s*(->|-)\s*(\w{1,3})(?:\s+(\d+))?$/);
    if (!m) return { ok: false, error: `Line ${i + 1}: write an edge like A-B 4 or A->B 2.` };
    const [, u, arrow, v, w] = m;
    if (arrow === "->") directed = true;
    edges.push({ u, v, w: w === undefined ? 1 : Number(w), dir: arrow === "->" });
    nodes.add(u);
    nodes.add(v);
  }
  if (!edges.length) return { ok: false, error: "Add at least one edge." };
  if (nodes.size > 12) return { ok: false, error: "Keep it to 12 nodes or fewer." };
  const adj = {};
  for (const n of [...nodes].sort()) adj[n] = [];
  for (const e of edges) {
    adj[e.u].push({ to: e.v, w: e.w });
    if (!e.dir) adj[e.v].push({ to: e.u, w: e.w });
  }
  for (const n of Object.keys(adj)) adj[n].sort((x, y) => x.to.localeCompare(y.to));
  return { ok: true, nodes: Object.keys(adj), edges, adj, directed };
}

/**
 * BFS / DFS / Dijkstra from `start`. Steps: { visit, frontier, visited, dist?, prev, edge, note }.
 * Returns { steps, order, dist, prev }.
 */
export function traverse(g, algo, start) {
  const visited = new Set();
  const prev = {};
  const steps = [];
  const order = [];
  if (algo === "dijkstra") {
    const dist = Object.fromEntries(g.nodes.map((n) => [n, Infinity]));
    dist[start] = 0;
    const done = new Set();
    for (;;) {
      const candidates = g.nodes.filter((n) => !done.has(n) && dist[n] < Infinity).sort((a, b) => dist[a] - dist[b] || a.localeCompare(b));
      if (!candidates.length) break;
      const u = candidates[0];
      done.add(u);
      order.push(u);
      const relaxed = [];
      for (const { to, w } of g.adj[u]) {
        if (done.has(to)) continue;
        if (dist[u] + w < dist[to]) {
          relaxed.push(`${to}: ${dist[to] === Infinity ? "∞" : dist[to]} → ${dist[u] + w}`);
          dist[to] = dist[u] + w;
          prev[to] = u;
        }
      }
      steps.push({ visit: u, edge: prev[u] ? [prev[u], u] : null, visited: [...done], frontier: g.nodes.filter((n) => !done.has(n) && dist[n] < Infinity), dist: { ...dist }, prev: { ...prev }, note: relaxed.length ? `relax ${relaxed.join(", ")}` : "no shorter paths found" });
    }
    return { steps, order, dist, prev };
  }
  const frontier = [start];
  const seen = new Set([start]);
  while (frontier.length) {
    const u = algo === "bfs" ? frontier.shift() : frontier.pop();
    if (algo === "dfs" && visited.has(u)) continue;
    visited.add(u);
    order.push(u);
    const added = [];
    const nbrs = algo === "dfs" ? [...g.adj[u]].reverse() : g.adj[u];
    for (const { to } of nbrs) {
      if (algo === "bfs" ? !seen.has(to) : !visited.has(to)) {
        if (algo === "bfs") {
          seen.add(to);
          prev[to] = u; // first discoverer = BFS tree parent
        } else prev[to] = u; // DFS: the latest pusher is the one that gets popped
        frontier.push(to);
        added.push(to);
      }
    }
    steps.push({ visit: u, edge: prev[u] && visited.has(prev[u]) ? [prev[u], u] : null, visited: [...visited], frontier: [...frontier], prev: { ...prev }, note: added.length ? `add ${added.join(", ")} to the ${algo === "bfs" ? "queue" : "stack"}` : "nothing new to add" });
  }
  // BFS levels as distances
  const dist = {};
  if (algo === "bfs") {
    dist[start] = 0;
    for (const u of order) for (const { to } of g.adj[u]) if (prev[to] === u && dist[to] === undefined) dist[to] = dist[u] + 1;
  }
  return { steps, order, dist, prev };
}

export function pathTo(prev, start, end) {
  if (start === end) return [start];
  if (!(end in prev)) return null;
  const path = [end];
  while (path[0] !== start) {
    const p = prev[path[0]];
    if (p === undefined || path.includes(p)) return null;
    path.unshift(p);
  }
  return path;
}
