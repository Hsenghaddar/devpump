// NFA with ε-moves, subset construction and DFA minimization (pure functions).

/** ε-NFA for binary strings ending in 01. "" is the ε symbol. */
export const NFA_ENDS_IN_01 = {
  states: ["s", "p0", "p1", "p2"],
  alphabet: ["0", "1"],
  start: "s",
  accept: ["p2"],
  delta: {
    s: { "": ["p0"] },
    p0: { 0: ["p0", "p1"], 1: ["p0"] },
    p1: { 1: ["p2"] },
    p2: {},
  },
};

const sortSet = (set) => [...set].sort((a, b) => a.localeCompare(b, "en", { numeric: true }));

/** All states reachable from `states` using only ε-moves (including themselves). */
export function epsClosure(nfa, states) {
  const seen = new Set(states);
  const stack = [...states];
  while (stack.length) {
    const q = stack.pop();
    for (const r of nfa.delta[q]?.[""] ?? []) {
      if (!seen.has(r)) {
        seen.add(r);
        stack.push(r);
      }
    }
  }
  return sortSet(seen);
}

/** States reachable from `states` on one symbol (no closure). */
export function move(nfa, states, symbol) {
  const out = new Set();
  for (const q of states) for (const r of nfa.delta[q]?.[symbol] ?? []) out.add(r);
  return sortSet(out);
}

/** Trace the active state set. Returns { ok, start, moves: [{ symbol, from, moved, to }], final, accepted }. */
export function runNfa(nfa, input) {
  const bad = [...input].findIndex((c) => !nfa.alphabet.includes(c));
  if (bad !== -1) return { ok: false, index: bad };
  const start = epsClosure(nfa, [nfa.start]);
  let cur = start;
  const moves = [];
  for (const symbol of input) {
    const moved = move(nfa, cur, symbol);
    const to = epsClosure(nfa, moved);
    moves.push({ symbol, from: cur, moved, to });
    cur = to;
  }
  return { ok: true, start, moves, final: cur, accepted: cur.some((q) => nfa.accept.includes(q)) };
}

const key = (set) => `{${set.join(",")}}`;

/**
 * Subset construction. DFA states are named A, B, C… in discovery order.
 * Returns { states: [{ name, set, accepting }], delta: { name: { sym: name } }, start, rows (discovery log) }.
 */
export function subsetConstruction(nfa) {
  const names = new Map();
  const states = [];
  const delta = {};
  const rows = [];
  const add = (set) => {
    const k = key(set);
    if (!names.has(k)) {
      const name = String.fromCharCode(65 + states.length);
      names.set(k, name);
      states.push({ name, set, accepting: set.some((q) => nfa.accept.includes(q)) });
      queue.push(set);
    }
    return names.get(k);
  };
  const queue = [];
  const start = add(epsClosure(nfa, [nfa.start]));
  while (queue.length) {
    const set = queue.shift();
    const from = names.get(key(set));
    delta[from] = {};
    for (const a of nfa.alphabet) {
      const target = epsClosure(nfa, move(nfa, set, a));
      const isNew = !names.has(key(target));
      const to = add(target);
      delta[from][a] = to;
      rows.push({ from, fromSet: set, symbol: a, toSet: target, to, isNew });
    }
  }
  return { states, delta, start, alphabet: nfa.alphabet, rows };
}

/**
 * Minimize a DFA by partition refinement.
 * dfa: { states: [{ name, accepting }], delta, alphabet, start }
 * Returns { rounds: [[[names]]], blocks: [[names]] }.
 */
export function minimize(dfa) {
  const reachable = new Set([dfa.start]);
  const st = [dfa.start];
  while (st.length) {
    const q = st.pop();
    for (const a of dfa.alphabet) {
      const r = dfa.delta[q][a];
      if (!reachable.has(r)) {
        reachable.add(r);
        st.push(r);
      }
    }
  }
  const live = dfa.states.filter((s) => reachable.has(s.name));
  let blocks = [live.filter((s) => s.accepting).map((s) => s.name), live.filter((s) => !s.accepting).map((s) => s.name)].filter((b) => b.length);
  const rounds = [blocks];
  for (;;) {
    const blockOf = (q) => blocks.findIndex((b) => b.includes(q));
    const next = [];
    for (const b of blocks) {
      const groups = new Map();
      for (const q of b) {
        const sig = dfa.alphabet.map((a) => blockOf(dfa.delta[q][a])).join(",");
        if (!groups.has(sig)) groups.set(sig, []);
        groups.get(sig).push(q);
      }
      next.push(...groups.values());
    }
    if (next.length === blocks.length) break;
    blocks = next;
    rounds.push(blocks);
  }
  return { rounds, blocks, unreachable: dfa.states.filter((s) => !reachable.has(s.name)).map((s) => s.name) };
}
