// Single-tape Turing machines. "_" is the blank symbol.

export const BLANK = "_";

export const MACHINES = {
  anbn: {
    name: "Decide 0ⁿ1ⁿ",
    blurb: "Cross off a 0 (X), find and cross off a matching 1 (Y), come back, repeat.",
    alphabet: ["0", "1"],
    start: "q0",
    accept: "qacc",
    reject: "qrej",
    delta: {
      q0: { 0: ["q1", "X", "R"], Y: ["q3", "Y", "R"], _: ["qacc", "_", "R"] },
      q1: { 0: ["q1", "0", "R"], Y: ["q1", "Y", "R"], 1: ["q2", "Y", "L"] },
      q2: { 0: ["q2", "0", "L"], Y: ["q2", "Y", "L"], X: ["q0", "X", "R"] },
      q3: { Y: ["q3", "Y", "R"], _: ["qacc", "_", "R"] },
    },
    meaning: {
      q0: "find the next unmarked 0",
      q1: "walk right to the first 1",
      q2: "walk back left to the last X",
      q3: "check nothing but Ys is left",
    },
  },
  increment: {
    name: "Binary +1",
    blurb: "Walk to the right end, then add one: turn trailing 1s into 0s and the first 0 (or blank) into 1.",
    alphabet: ["0", "1"],
    start: "q0",
    accept: "qacc",
    reject: "qrej",
    delta: {
      q0: { 0: ["q0", "0", "R"], 1: ["q0", "1", "R"], _: ["q1", "_", "L"] },
      q1: { 1: ["q1", "0", "L"], 0: ["q2", "1", "L"], _: ["q2", "1", "L"] },
      q2: { 0: ["q2", "0", "L"], 1: ["q2", "1", "L"], _: ["qacc", "_", "R"] },
    },
    meaning: {
      q0: "walk to the right end",
      q1: "carry: 1 becomes 0, keep going left",
      q2: "done adding, walk back to the start",
    },
  },
};

/**
 * Run a TM. Returns { ok, steps: [{ state, head, tape, read, write, move, next }], halted, accepted, outcome, final }.
 * outcome: "accept" | "reject" | "limit". Tape is an object { index: symbol } snapshot per step.
 */
export function runTm(m, input, limit = 400) {
  const bad = [...input].findIndex((c) => !m.alphabet.includes(c));
  if (bad !== -1) return { ok: false, index: bad, error: `"${input[bad]}" isn't in the input alphabet {${m.alphabet.join(", ")}}.` };
  const tape = {};
  [...input].forEach((c, i) => (tape[i] = c));
  let state = m.start;
  let head = 0;
  const steps = [];
  for (let n = 0; n < limit; n++) {
    if (state === m.accept || state === m.reject) break;
    const read = tape[head] ?? BLANK;
    const rule = m.delta[state]?.[read];
    if (!rule) {
      steps.push({ state, head, tape: { ...tape }, read, missing: true, next: m.reject });
      state = m.reject;
      break;
    }
    const [next, write, move] = rule;
    const before = { ...tape };
    tape[head] = write;
    steps.push({ state, head, tape: before, read, write, move, next, after: { ...tape } });
    head += move === "R" ? 1 : -1;
    state = next;
  }
  const outcome = state === m.accept ? "accept" : state === m.reject ? "reject" : "limit";
  return { ok: true, steps, outcome, accepted: outcome === "accept", final: { state, head, tape: { ...tape } } };
}

/** Tape contents as a string between the leftmost and rightmost non-blank cells. */
export function tapeText(tape) {
  const idx = Object.keys(tape).map(Number).filter((i) => tape[i] !== BLANK);
  if (!idx.length) return "";
  let s = "";
  for (let i = Math.min(...idx); i <= Math.max(...idx); i++) s += tape[i] ?? BLANK;
  return s;
}
