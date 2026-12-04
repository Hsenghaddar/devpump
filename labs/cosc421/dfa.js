// Pure DFA simulation. The trace and the verdict come from the same run.

/** Binary strings that end in 01. */
export const ENDS_IN_01 = {
  name: "Binary strings ending in 01",
  states: ["q0", "q1", "q2"],
  alphabet: ["0", "1"],
  start: "q0",
  accept: ["q2"],
  delta: {
    q0: { 0: "q1", 1: "q0" },
    q1: { 0: "q1", 1: "q2" },
    q2: { 0: "q1", 1: "q0" },
  },
  meaning: {
    q0: "haven't just seen a 0",
    q1: "last symbol was 0",
    q2: "last two symbols were 01",
  },
};

/**
 * Run a DFA on an input string.
 * Returns { ok: false, error, index } for a symbol outside the alphabet,
 * otherwise { ok: true, moves: [{ index, symbol, from, to }], final, accepted }.
 */
export function runDfa(dfa, input) {
  const bad = [...input].findIndex((c) => !dfa.alphabet.includes(c));
  if (bad !== -1) {
    return {
      ok: false,
      index: bad,
      error: `"${input[bad]}" at position ${bad} is not in the alphabet {${dfa.alphabet.join(", ")}}.`,
    };
  }
  const moves = [];
  let state = dfa.start;
  [...input].forEach((symbol, index) => {
    const to = dfa.delta[state][symbol];
    moves.push({ index, symbol, from: state, to });
    state = to;
  });
  return { ok: true, moves, final: state, accepted: dfa.accept.includes(state) };
}
