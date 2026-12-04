// A small backtracking regex engine that records every step it takes,
// so Form check can replay exactly how a match is found (or not).
//
// Supported: literals, escapes (\d \w \s \D \W \S \b \B \n \t \r and escaped
// punctuation), ".", [classes] incl. ranges and negation, (groups), (?:groups),
// alternation "|", quantifiers * + ? {n} {n,} {n,m} (greedy and lazy), ^ and $.
// Flags: i, m, s. Not supported: lookarounds, backreferences, named groups, unicode
// property escapes. The tool itself uses the browser's real RegExp; this engine
// is only for the visual trace.

export class UnsupportedError extends Error {}

const SHORTHAND = {
  d: { label: "a digit (0–9)", test: (c) => c >= "0" && c <= "9" },
  w: { label: "a word character (letter, digit or _)", test: (c) => /\w/.test(c) },
  s: { label: "a whitespace character", test: (c) => /\s/.test(c) },
};

export function parse(pattern) {
  let i = 0;
  let groupCount = 0;
  const peek = () => pattern[i];
  const eof = () => i >= pattern.length;

  function parseAlt() {
    const start = i;
    const options = [parseSeq()];
    while (peek() === "|") {
      i++;
      options.push(parseSeq());
    }
    return options.length === 1 ? options[0] : { type: "alt", options, start, end: i };
  }

  function parseSeq() {
    const start = i;
    const items = [];
    while (!eof() && peek() !== "|" && peek() !== ")") {
      const atom = parseAtom();
      items.push(parseQuant(atom));
    }
    return { type: "seq", items, start, end: i };
  }

  function parseQuant(atom) {
    const start = atom.start;
    let min, max;
    const c = peek();
    if (c === "*") [min, max] = [0, Infinity];
    else if (c === "+") [min, max] = [1, Infinity];
    else if (c === "?") [min, max] = [0, 1];
    else if (c === "{") {
      const m = /^\{(\d+)(,(\d*))?\}/.exec(pattern.slice(i));
      if (!m) return atom; // literal "{"
      min = +m[1];
      max = m[2] ? (m[3] === "" ? Infinity : +m[3]) : min;
      if (max < min) throw new Error("numbers out of order in {} quantifier");
      i += m[0].length - 1;
    } else return atom;
    i++;
    if (atom.type === "bol" || atom.type === "eol" || atom.type === "wordb") {
      throw new Error("nothing to repeat");
    }
    let greedy = true;
    if (peek() === "?") {
      greedy = false;
      i++;
    }
    if (["*", "+", "?"].includes(peek()) || /^\{\d+(,\d*)?\}/.test(pattern.slice(i))) {
      throw new Error("nothing to repeat");
    }
    return { type: "quant", min, max, greedy, body: atom, start, end: i };
  }

  function parseEscape(inClass) {
    // pattern[i] is the char after "\"
    const c = pattern[i++];
    if (c === undefined) throw new Error("\\ at end of pattern");
    const lower = c.toLowerCase();
    if (SHORTHAND[lower]) return { kind: "short", key: lower, negate: c !== lower };
    if (!inClass && c === "b") return { kind: "anchor", type: "wordb" };
    if (!inClass && c === "B") return { kind: "anchor", type: "nwordb" };
    if (/[1-9]/.test(c)) throw new UnsupportedError("backreferences (\\1)");
    if (c === "k") throw new UnsupportedError("named backreferences (\\k)");
    if (c === "p" || c === "P") throw new UnsupportedError("unicode property escapes (\\p{…})");
    if (c === "u" || c === "x") throw new UnsupportedError(`\\${c} escapes`);
    const map = { n: "\n", t: "\t", r: "\r", f: "\f", v: "\v", 0: "\0" };
    return { kind: "char", ch: map[c] ?? c };
  }

  function parseClass() {
    const start = i;
    i++; // [
    let negate = false;
    if (peek() === "^") {
      negate = true;
      i++;
    }
    const items = []; // in JS, "[]" is an empty class (matches nothing), "[^]" matches anything
    while (!eof() && peek() !== "]") {
      let lo;
      if (peek() === "\\") {
        i++;
        const e = parseEscape(true);
        if (e.kind === "short") {
          items.push(e);
          continue;
        }
        lo = e.ch;
      } else lo = pattern[i++];
      if (peek() === "-" && pattern[i + 1] !== "]" && pattern[i + 1] !== undefined) {
        i++;
        let hi;
        if (peek() === "\\") {
          i++;
          const e = parseEscape(true);
          if (e.kind === "short") throw new Error("invalid range in character class");
          hi = e.ch;
        } else hi = pattern[i++];
        if (hi < lo) throw new Error("range out of order in character class");
        items.push({ kind: "range", lo, hi });
      } else items.push({ kind: "range", lo, hi: lo });
    }
    if (peek() !== "]") throw new Error("missing ] to close the character class");
    i++;
    return { type: "class", negate, items, start, end: i };
  }

  function parseAtom() {
    const start = i;
    const c = pattern[i];
    if (c === "(") {
      i++;
      let capture = true;
      if (pattern.startsWith("?:", i)) {
        capture = false;
        i += 2;
      } else if (peek() === "?") {
        const kind = pattern.startsWith("?<", i) && !/^\?<[=!]/.test(pattern.slice(i)) ? "named groups" : "lookarounds";
        throw new UnsupportedError(kind);
      }
      const index = capture ? ++groupCount : null;
      const body = parseAlt();
      if (peek() !== ")") throw new Error("missing ) to close the group");
      i++;
      return { type: "group", capture, index, body, start, end: i };
    }
    if (c === "[") return parseClass();
    if (c === ".") {
      i++;
      return { type: "any", start, end: i };
    }
    if (c === "^") {
      i++;
      return { type: "bol", start, end: i };
    }
    if (c === "$") {
      i++;
      return { type: "eol", start, end: i };
    }
    if (c === "*" || c === "+" || c === "?") throw new Error("nothing to repeat");
    if (c === "\\") {
      i++;
      const e = parseEscape(false);
      if (e.kind === "anchor") return { type: e.type, start, end: i };
      if (e.kind === "short") return { type: "class", negate: false, items: [e], start, end: i, short: true };
      return { type: "char", ch: e.ch, start, end: i };
    }
    i++;
    return { type: "char", ch: c, start, end: i };
  }

  const ast = parseAlt();
  if (!eof()) throw new Error("unmatched )");
  return { ast, groupCount };
}

/* ---------- matching ---------- */

function sameChar(a, b, ignoreCase) {
  return a === b || (ignoreCase && a.toLowerCase() === b.toLowerCase());
}

function classTest(node, c, ignoreCase) {
  const hit = node.items.some((it) => {
    if (it.kind === "short") return SHORTHAND[it.key].test(c) !== it.negate;
    if (c >= it.lo && c <= it.hi) return true;
    if (ignoreCase) {
      const l = c.toLowerCase();
      const u = c.toUpperCase();
      return (l >= it.lo && l <= it.hi) || (u >= it.lo && u <= it.hi);
    }
    return false;
  });
  return hit !== node.negate;
}

const isWordAt = (s, p) => p >= 0 && p < s.length && /\w/.test(s[p]);

/**
 * Run the pattern against str from each start position until one matches,
 * recording events. Returns { match, events, steps, backtracks, aborted }.
 *  event: { kind: 'start'|'match'|'fail'|'backtrack', node?, pos, note? }
 */
export function trace(parsed, str, flags = "", { maxSteps = 20000, maxEvents = 3000 } = {}) {
  const ignoreCase = flags.includes("i");
  const multiline = flags.includes("m");
  const dotAll = flags.includes("s");
  const events = [];
  let steps = 0;
  let backtracks = 0;
  const ABORT = {};
  let caps = [];

  const log = (e) => {
    if (e.kind === "backtrack") backtracks++;
    else steps++;
    if (events.length < maxEvents) events.push(e);
    if (steps > maxSteps) throw ABORT;
  };

  function m(node, pos, k) {
    switch (node.type) {
      case "seq":
        return seq(node.items, 0, pos, k);
      case "alt": {
        for (let n = 0; n < node.options.length; n++) {
          if (n > 0) log({ kind: "backtrack", node, pos, note: `option ${n} failed, try option ${n + 1}` });
          if (m(node.options[n], pos, k)) return true;
        }
        return false;
      }
      case "char":
      case "any":
      case "class": {
        const c = str[pos];
        let ok = pos < str.length;
        if (ok) {
          if (node.type === "char") ok = sameChar(node.ch, c, ignoreCase);
          else if (node.type === "any") ok = dotAll || !"\n\r  ".includes(c);
          else ok = classTest(node, c, ignoreCase);
        }
        log({ kind: ok ? "match" : "fail", node, pos });
        return ok && k(pos + 1);
      }
      case "bol":
      case "eol":
      case "wordb":
      case "nwordb": {
        let ok;
        if (node.type === "bol") ok = pos === 0 || (multiline && str[pos - 1] === "\n");
        else if (node.type === "eol") ok = pos === str.length || (multiline && str[pos] === "\n");
        else {
          const b = isWordAt(str, pos - 1) !== isWordAt(str, pos);
          ok = node.type === "wordb" ? b : !b;
        }
        log({ kind: ok ? "match" : "fail", node, pos });
        return ok && k(pos);
      }
      case "group": {
        if (!node.capture) return m(node.body, pos, k);
        return m(node.body, pos, (p) => {
          const prev = caps[node.index];
          caps[node.index] = [pos, p];
          if (k(p)) return true;
          caps[node.index] = prev;
          return false;
        });
      }
      case "quant":
        return rep(node, pos, 0, k);
      default:
        return false;
    }
  }

  function seq(items, idx, pos, k) {
    if (idx === items.length) return k(pos);
    return m(items[idx], pos, (p) => seq(items, idx + 1, p, k));
  }

  function rep(node, pos, count, k) {
    const canMore = count < node.max;
    let bodyMatched = false;
    const more = () =>
      canMore &&
      m(node.body, pos, (p) => {
        if (p === pos && count >= node.min) return false; // empty-loop guard
        bodyMatched = true;
        return rep(node, p, count + 1, k);
      });
    const stop = () => count >= node.min && k(pos);
    if (node.greedy) {
      if (more()) return true;
      if (count < node.min) return false;
      // Only a real backtrack if a longer repetition was taken and then failed later.
      if (bodyMatched) log({ kind: "backtrack", node, pos, note: `give back: stop after ${count}, then try the rest` });
      return stop();
    }
    if (stop()) return true;
    if (!canMore) return false;
    log({ kind: "backtrack", node, pos, note: `lazy: rest failed, take one more (now ${count + 1})` });
    return more();
  }

  let match = null;
  let aborted = false;
  try {
    for (let start = 0; start <= str.length; start++) {
      caps = [];
      log({ kind: "start", pos: start });
      let end = -1;
      if (
        m(parsed.ast, start, (p) => {
          end = p;
          return true;
        })
      ) {
        const groups = [];
        for (let g = 1; g <= parsed.groupCount; g++) groups.push(caps[g] ? str.slice(caps[g][0], caps[g][1]) : undefined);
        match = { index: start, end, text: str.slice(start, end), groups };
        break;
      }
    }
  } catch (e) {
    if (e !== ABORT) throw e;
    aborted = true;
  }
  return { match, events, steps, backtracks, aborted, truncated: events.length >= maxEvents };
}

/* ---------- plain-English description ---------- */

const show = (ch) =>
  ({ "\n": "\\n", "\t": "\\t", "\r": "\\r", " ": "space" })[ch] ?? ch;

export function describeAtom(node) {
  switch (node.type) {
    case "char":
      return `the character "${show(node.ch)}"`;
    case "any":
      return "any character (except a line break)";
    case "class": {
      if (node.short && node.items.length === 1) {
        const it = node.items[0];
        return it.negate ? `anything except ${SHORTHAND[it.key].label}` : SHORTHAND[it.key].label;
      }
      const parts = node.items.map((it) =>
        it.kind === "short"
          ? (it.negate ? "not " : "") + SHORTHAND[it.key].label
          : it.lo === it.hi
            ? `"${show(it.lo)}"`
            : `${show(it.lo)}–${show(it.hi)}`
      );
      return `${node.negate ? "any character except" : "one of"}: ${parts.join(", ")}`;
    }
    case "bol":
      return "the start of the text";
    case "eol":
      return "the end of the text";
    case "wordb":
      return "a word boundary";
    case "nwordb":
      return "a non-word boundary";
    case "group":
      return node.capture ? `group #${node.index}` : "a non-capturing group";
    case "alt":
      return `either of ${node.options.length} options`;
    case "seq":
      return "a sequence";
    case "quant": {
      const { min, max } = node;
      let times;
      if (min === 0 && max === Infinity) times = "zero or more times";
      else if (min === 1 && max === Infinity) times = "one or more times";
      else if (min === 0 && max === 1) times = "optional (zero or one time)";
      else if (min === max) times = `exactly ${min} times`;
      else if (max === Infinity) times = `${min} or more times`;
      else times = `between ${min} and ${max} times`;
      return `${times}${node.greedy ? "" : ", as few as possible (lazy)"}`;
    }
    default:
      return node.type;
  }
}

/** Top-level tokens for the "split into tokens" step. */
export function topTokens(ast) {
  if (ast.type === "seq") return ast.items;
  return [ast];
}

/** A short human caption for one trace event. */
export function caption(ev, pattern, str) {
  const c = str[ev.pos];
  const at = c === undefined ? "the end of the text" : `"${show(c)}" (position ${ev.pos})`;
  const tok = ev.node ? pattern.slice(ev.node.start, ev.node.end) : "";
  switch (ev.kind) {
    case "start":
      return `Try a match starting at position ${ev.pos}`;
    case "match":
      return `${tok} vs ${at}: matches`;
    case "fail":
      return `${tok} vs ${at}: no match`;
    case "backtrack":
      return `↩ Backtrack on ${tok}: ${ev.note}`;
    default:
      return "";
  }
}
