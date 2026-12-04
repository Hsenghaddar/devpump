// Context-free grammars: parsing, leftmost derivations, nullable variables,
// removing ε-productions, and classifying right-linear (regular) grammars.

export const EPS = "ε";

/**
 * Parse lines like "S -> aSb | ε". Variables are uppercase letters; every other
 * non-space character is a terminal. The first line's left side is the start symbol.
 * Returns { ok, start, vars: [], terminals: [], rules: { A: [[sym...], ...] } } or { ok:false, error }.
 */
export function parseGrammar(text) {
  const lines = text.split("\n").map((l) => l.trim()).filter(Boolean);
  if (!lines.length) return { ok: false, error: "Write at least one production, like S -> aSb | ε." };
  const rules = {};
  const order = [];
  for (const [n, line] of lines.entries()) {
    const m = line.match(/^([A-Z])\s*(?:->|→)\s*(.+)$/);
    if (!m) return { ok: false, error: `Line ${n + 1}: write it as A -> … with a single uppercase letter on the left.` };
    const [, head, body] = m;
    if (!rules[head]) {
      rules[head] = [];
      order.push(head);
    }
    for (const alt of body.split("|")) {
      const a = alt.replace(/\s+/g, "").replace(/eps/gi, EPS);
      if (!a) return { ok: false, error: `Line ${n + 1}: an alternative is empty. Write ε for the empty string.` };
      rules[head].push(a === EPS ? [] : [...a.replace(new RegExp(EPS, "g"), "")]);
    }
  }
  const used = new Set(Object.values(rules).flat(2).filter(isVar));
  for (const v of used) if (!rules[v]) return { ok: false, error: `${v} is used but has no productions.` };
  const terminals = [...new Set(Object.values(rules).flat(2).filter((c) => !isVar(c)))].sort();
  return { ok: true, start: order[0], vars: order, terminals, rules };
}

export const isVar = (c) => /^[A-Z]$/.test(c);
export const showBody = (body) => (body.length ? body.join("") : EPS);
export const showRules = (g, rules = g.rules) =>
  Object.keys(rules).map((v) => `${v} → ${rules[v].map(showBody).join(" | ") || "∅"}`);

/** Iteratively find nullable variables. Returns { nullable: Set, rounds: [[vars added]] }. */
export function nullable(g) {
  const set = new Set();
  const rounds = [];
  for (;;) {
    const added = g.vars.filter((v) => !set.has(v) && g.rules[v].some((b) => b.every((s) => set.has(s))));
    if (!added.length) break;
    added.forEach((v) => set.add(v));
    rounds.push(added);
  }
  return { nullable: set, rounds };
}

/** Remove ε-productions: for every body, add each version with nullable variables dropped. */
export function removeNull(g, nullSet) {
  const rules = {};
  for (const v of g.vars) {
    const out = new Map();
    for (const body of g.rules[v]) {
      const idx = body.map((s, i) => (nullSet.has(s) ? i : -1)).filter((i) => i >= 0);
      for (let mask = 0; mask < 1 << idx.length; mask++) {
        const drop = new Set(idx.filter((_, k) => mask & (1 << k)));
        const nb = body.filter((_, i) => !drop.has(i));
        if (nb.length) out.set(nb.join(""), nb);
      }
    }
    rules[v] = [...out.values()];
  }
  return { rules, keepsEmpty: nullSet.has(g.start) };
}

/** Right-linear (every body is terminals optionally followed by one variable) → regular. */
export function classify(g) {
  const rightLinear = Object.values(g.rules).every((bodies) =>
    bodies.every((b) => b.filter(isVar).length <= 1 && (b.length === 0 || !b.slice(0, -1).some(isVar)))
  );
  return rightLinear ? "regular" : "context-free";
}

/**
 * Find a leftmost derivation of `target` by breadth-first search with pruning.
 * Returns { ok: true, steps: [{ form, var, body, at }] } (form = symbols after the step),
 * { ok: false, reason } when not derivable within the search limit.
 */
export function leftmostDerivation(g, target, limit = 40000) {
  const nullSet = nullable(g).nullable;
  const minLen = (form) => form.filter((s) => !nullSet.has(s)).length;
  const start = [g.start];
  const key = (f) => f.join("");
  const seen = new Map([[key(start), null]]);
  const queue = [start];
  let explored = 0;
  while (queue.length) {
    const form = queue.shift();
    if (++explored > limit) return { ok: false, reason: "limit" };
    const at = form.findIndex(isVar);
    if (at === -1) {
      if (key(form) === target) return { ok: true, steps: rebuild(seen, key(form)) };
      continue;
    }
    for (const body of g.rules[form[at]]) {
      const next = [...form.slice(0, at), ...body, ...form.slice(at + 1)];
      const prefixEnd = next.findIndex(isVar);
      const prefix = (prefixEnd === -1 ? next : next.slice(0, prefixEnd)).join("");
      if (!target.startsWith(prefix)) continue;
      if (prefixEnd === -1 && prefix !== target) continue;
      if (minLen(next) > target.length) continue;
      if (next.length > target.length * 2 + 6) continue;
      const k = key(next);
      if (seen.has(k)) continue;
      seen.set(k, { prev: key(form), var: form[at], body, at });
      queue.push(next);
    }
  }
  return { ok: false, reason: "not-in-language" };
}

function rebuild(seen, k) {
  const steps = [];
  let cur = k;
  while (seen.get(cur)) {
    const info = seen.get(cur);
    steps.unshift({ form: [...cur], var: info.var, body: info.body, at: info.at });
    cur = info.prev;
  }
  return steps;
}

/** Short strings the grammar generates (BFS over leftmost forms), shortest first. */
export function sampleStrings(g, maxLen = 6, cap = 12) {
  const found = new Set();
  const seen = new Set([g.start]);
  const queue = [[g.start]];
  let guard = 0;
  while (queue.length && found.size < cap && guard++ < 20000) {
    const form = queue.shift();
    const at = form.findIndex(isVar);
    if (at === -1) {
      found.add(form.join(""));
      continue;
    }
    for (const body of g.rules[form[at]]) {
      const next = [...form.slice(0, at), ...body, ...form.slice(at + 1)];
      if (next.filter((s) => !isVar(s)).length > maxLen || next.length > maxLen + 4) continue;
      const k = next.join("");
      if (!seen.has(k)) {
        seen.add(k);
        queue.push(next);
      }
    }
  }
  return [...found].sort((a, b) => a.length - b.length || a.localeCompare(b));
}
