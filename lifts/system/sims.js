// System design simulations: caching, load balancing, rate limiting, consistent hashing.

export function parseList(text, max = 30) {
  const parts = text.split(/[\s,]+/).filter(Boolean);
  if (!parts.length) return { ok: false, error: "Enter at least one item." };
  if (parts.length > max) return { ok: false, error: `Use ${max} items or fewer.` };
  return { ok: true, items: parts };
}
export function parseNums(text, max = 30) {
  const l = parseList(text, max);
  if (!l.ok) return l;
  if (l.items.some((x) => !/^\d+$/.test(x))) return { ok: false, error: "Use whole numbers separated by commas." };
  return { ok: true, items: l.items.map(Number) };
}

/* ---------- caching (cache-aside, LRU) ---------- */
export function simulateCache(requests, capacity, cacheMs, dbMs) {
  const cache = []; // most recent at the end
  const steps = [];
  let hits = 0;
  for (const key of requests) {
    const before = [...cache];
    const at = cache.indexOf(key);
    let evicted = null;
    let hit = false;
    if (at >= 0) {
      hit = true;
      hits++;
      cache.splice(at, 1);
      cache.push(key);
    } else {
      if (cache.length >= capacity) evicted = cache.shift();
      cache.push(key);
    }
    steps.push({ key, hit, evicted, before, after: [...cache], latency: hit ? cacheMs : cacheMs + dbMs });
  }
  const total = steps.reduce((s, x) => s + x.latency, 0);
  return { steps, hits, misses: requests.length - hits, ratio: requests.length ? hits / requests.length : 0, avg: requests.length ? total / requests.length : 0, noCacheAvg: dbMs };
}

/* ---------- load balancing ---------- */
export const LB_ALGOS = { rr: "Round robin", least: "Least connections", hash: "IP hash" };

function fnv(str) {
  let h = 0x811c9dc5;
  for (const c of str) {
    h ^= c.charCodeAt(0);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  // MurmurHash3 finaliser: spreads similar strings (user1, user2…) across the whole range
  h ^= h >>> 16;
  h = Math.imul(h, 0x85ebca6b) >>> 0;
  h ^= h >>> 13;
  h = Math.imul(h, 0xc2b2ae35) >>> 0;
  h ^= h >>> 16;
  return h >>> 0;
}

/** Requests arrive every `gap` ms; durations[i] = time to serve; clients[i] = client id for IP hash. */
export function simulateLB(algo, servers, durations, gap, clients) {
  const busyUntil = Array.from({ length: servers }, () => []);
  const steps = [];
  let rr = 0;
  durations.forEach((dur, i) => {
    const t = i * gap;
    const active = busyUntil.map((ends) => ends.filter((e) => e > t).length);
    let s;
    let why;
    if (algo === "rr") {
      s = rr % servers;
      rr++;
      why = `next in turn: server ${s + 1}`;
    } else if (algo === "least") {
      const min = Math.min(...active);
      s = active.indexOf(min);
      why = `fewest active connections (${min})`;
    } else {
      const c = clients[i % clients.length];
      s = fnv(c) % servers;
      why = `hash(${c}) mod ${servers} = ${s}`;
    }
    busyUntil[s].push(t + dur);
    steps.push({ i, t, dur, server: s, active, why, client: clients[i % clients.length] });
  });
  const load = Array.from({ length: servers }, (_, s) => steps.filter((x) => x.server === s).reduce((a, x) => a + x.dur, 0));
  let peak = 0;
  for (const st of steps) peak = Math.max(peak, st.active[st.server] + 1);
  return { steps, load, peak, count: Array.from({ length: servers }, (_, s) => steps.filter((x) => x.server === s).length) };
}

/* ---------- rate limiting ---------- */
/** Token bucket: capacity tokens, refill per second. times in ms. */
export function tokenBucket(times, capacity, refillPerSec) {
  let tokens = capacity;
  let last = 0;
  const steps = [];
  for (const t of times) {
    const refill = ((t - last) * refillPerSec) / 1000;
    const before = Math.min(capacity, tokens + refill);
    const ok = before >= 1;
    tokens = ok ? before - 1 : before;
    last = t;
    steps.push({ t, before, after: tokens, ok });
  }
  return { steps, allowed: steps.filter((s) => s.ok).length };
}
/** Fixed window: at most `limit` requests per window of `windowMs`. */
export function fixedWindow(times, limit, windowMs) {
  const counts = {};
  return times.map((t) => {
    const w = Math.floor(t / windowMs);
    counts[w] = (counts[w] ?? 0) + 1;
    return { t, window: w, ok: counts[w] <= limit };
  });
}

/* ---------- consistent hashing ---------- */
export const ringPos = (s) => fnv(s) % 360;

/** Map keys to nodes on a ring with `vnodes` virtual nodes each. */
export function ringAssign(nodes, keys, vnodes = 1) {
  const points = nodes.flatMap((n) => Array.from({ length: vnodes }, (_, v) => ({ node: n, pos: ringPos(vnodes > 1 ? `${n}#${v}` : n) }))).sort((a, b) => a.pos - b.pos || a.node.localeCompare(b.node));
  const map = {};
  const keyPos = {};
  for (const k of keys) {
    const p = ringPos(k);
    keyPos[k] = p;
    map[k] = (points.find((x) => x.pos >= p) ?? points[0]).node;
  }
  return { points, map, keyPos };
}
export const modAssign = (nodes, keys) => Object.fromEntries(keys.map((k) => [k, nodes[fnv(k) % nodes.length]]));
export const moved = (a, b) => Object.keys(a).filter((k) => a[k] !== b[k]);
