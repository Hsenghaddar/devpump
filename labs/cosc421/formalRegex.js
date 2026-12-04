// Formal regular expressions (course notation) and Thompson's construction.
//   +  union        ab  concatenation        *  Kleene star
//   ε  empty string  ∅  empty language       ( ) grouping
// Precedence: * binds tightest, then concatenation, then +.

export const EPS = "ε";
export const EMPTY = "∅";

/** Parse into an AST: { type: "sym"|"eps"|"empty"|"union"|"concat"|"star", ... , id }. */
export function parseFormal(src) {
  const text = src.replace(/\s+/g, "").replace(/eps/gi, EPS).replace(/\|/g, "+");
  if (!text) return { ok: false, error: "Type a regular expression, e.g. a(b+c)*d." };
  let i = 0;
  let nextId = 0;
  const node = (n) => ({ ...n, id: nextId++ });
  const fail = (msg) => {
    throw new Error(msg);
  };
  const peek = () => text[i];
  const isAtomStart = (c) => c !== undefined && c !== "+" && c !== ")" && c !== "*";

  function union() {
    let left = concat();
    while (peek() === "+") {
      i++;
      if (!isAtomStart(peek())) fail(`Missing a term after + at position ${i}.`);
      left = node({ type: "union", left, right: concat() });
    }
    return left;
  }
  function concat() {
    let left = star();
    while (isAtomStart(peek())) left = node({ type: "concat", left, right: star() });
    return left;
  }
  function star() {
    let a = atom();
    while (peek() === "*") {
      i++;
      a = node({ type: "star", inner: a });
    }
    return a;
  }
  function atom() {
    const c = peek();
    if (c === undefined) fail("The expression ends too early.");
    if (c === "(") {
      i++;
      if (peek() === ")") fail(`Empty parentheses at position ${i - 1}. Use ε for the empty string.`);
      const e = union();
      if (peek() !== ")") fail(`Missing ) to close the ( at position ${i}.`);
      i++;
      return e;
    }
    if (c === "*") fail(`* at position ${i} has nothing to repeat.`);
    if (c === "+" || c === ")") fail(`Unexpected ${c} at position ${i}.`);
    i++;
    if (c === EPS) return node({ type: "eps" });
    if (c === EMPTY) return node({ type: "empty" });
    if (!/^[a-z0-9]$/i.test(c)) fail(`"${c}" isn't allowed. Use letters or digits as symbols.`);
    return node({ type: "sym", value: c });
  }

  try {
    const ast = union();
    if (i < text.length) fail(`Unexpected ${text[i]} at position ${i}.`);
    return { ok: true, ast, text, alphabet: [...new Set([...text].filter((c) => /^[a-z0-9]$/i.test(c)))].sort() };
  } catch (e) {
    return { ok: false, error: e.message };
  }
}

/** Explicit form: · marks concatenation and brackets show how + groups. */
export function show(n) {
  const atomic = (c) => c.type === "sym" || c.type === "eps" || c.type === "empty" || c.type === "star";
  switch (n.type) {
    case "sym":
      return n.value;
    case "eps":
      return EPS;
    case "empty":
      return EMPTY;
    case "star":
      return n.inner.type === "sym" || n.inner.type === "eps" || n.inner.type === "empty" ? `${show(n.inner)}*` : `(${show(n.inner)})*`;
    case "concat":
      return [n.left, n.right].map((c) => (c.type === "union" ? `(${show(c)})` : show(c))).join("·");
    case "union":
      return [n.left, n.right].map((c) => (atomic(c) || c.type === "concat" || c.type === "union" ? show(c) : `(${show(c)})`)).join(" + ");
  }
}

/** Post-order list of nodes: the order Thompson's construction builds them. */
export function postOrder(n, out = []) {
  if (n.left) postOrder(n.left, out);
  if (n.right) postOrder(n.right, out);
  if (n.inner) postOrder(n.inner, out);
  out.push(n);
  return out;
}

/**
 * Thompson's construction. Returns { nfa, frags } where nfa is
 * { states, alphabet, start, accept, delta } ("" = ε) and frags maps node id → { start, end, states }.
 */
export function thompson(ast, alphabet) {
  let count = 0;
  const delta = {};
  const newState = () => {
    const q = `${count++}`;
    delta[q] = {};
    return q;
  };
  const add = (from, sym, to) => {
    (delta[from][sym] ??= []).push(to);
  };
  const frags = {};
  function build(n) {
    let s;
    let e;
    const before = count;
    if (n.type === "sym" || n.type === "eps") {
      s = newState();
      e = newState();
      add(s, n.type === "sym" ? n.value : "", e);
    } else if (n.type === "empty") {
      s = newState();
      e = newState();
    } else if (n.type === "concat") {
      const a = build(n.left);
      const b = build(n.right);
      add(a.end, "", b.start);
      s = a.start;
      e = b.end;
    } else if (n.type === "union") {
      s = newState();
      const a = build(n.left);
      const b = build(n.right);
      e = newState();
      add(s, "", a.start);
      add(s, "", b.start);
      add(a.end, "", e);
      add(b.end, "", e);
    } else {
      s = newState();
      const a = build(n.inner);
      e = newState();
      add(s, "", a.start);
      add(s, "", e);
      add(a.end, "", a.start);
      add(a.end, "", e);
    }
    frags[n.id] = { start: s, end: e, added: count - before, total: count };
    return { start: s, end: e };
  }
  const { start, end } = build(ast);
  const states = Object.keys(delta).sort((a, b) => a - b);
  return { nfa: { states, alphabet, start, accept: [end], delta }, frags };
}

/** All strings over `alphabet` up to `maxLen` accepted by the NFA, shortest first (capped). */
export function enumerate(nfa, run, maxLen = 4, cap = 24) {
  const out = [];
  let layer = [""];
  for (let len = 0; len <= maxLen && out.length < cap; len++) {
    for (const w of layer) {
      if (run(nfa, w).accepted) out.push(w);
      if (out.length >= cap) break;
    }
    layer = layer.flatMap((w) => nfa.alphabet.map((a) => w + a));
  }
  return out;
}

/** The same pattern in JavaScript syntax, anchored for full-string membership. */
export function toJs(n) {
  switch (n.type) {
    case "sym":
      return n.value;
    case "eps":
      return "";
    case "empty":
      return "[^\\s\\S]";
    case "star":
      return `(?:${toJs(n.inner)})*`;
    case "concat":
      return `${toJs(n.left)}${toJs(n.right)}`;
    case "union":
      return `(?:${toJs(n.left)}|${toJs(n.right)})`;
  }
}
