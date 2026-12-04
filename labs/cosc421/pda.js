// Pure PDA simulation for balanced parentheses.
// One control state q, stack alphabet {X, Z}; Z marks the bottom.
//   δ(q, (, Z) = (q, XZ)   δ(q, (, X) = (q, XX)   push for every (
//   δ(q, ), X) = (q, ε)                            pop for every )
// Accept when the whole input is read and only Z is left on the stack.

export const MAX_LEN = 24;

/**
 * Returns { ok: false, error, index } for symbols other than ( and ),
 * otherwise { ok: true, moves, accepted, reason, stopIndex }.
 * Each move: { index, symbol, before: string[], after: string[], action, rule }.
 * Stacks are listed bottom → top.
 */
export function runParenPda(input) {
  const bad = [...input].findIndex((c) => c !== "(" && c !== ")");
  if (bad !== -1) {
    return { ok: false, index: bad, error: `"${input[bad]}" at position ${bad} is not ( or ).` };
  }
  if (input.length > MAX_LEN) return { ok: false, index: MAX_LEN, error: `Keep it to ${MAX_LEN} symbols or fewer.` };

  const stack = ["Z"];
  const moves = [];
  for (let index = 0; index < input.length; index++) {
    const symbol = input[index];
    const before = [...stack];
    const top = stack.at(-1);
    if (symbol === "(") {
      stack.push("X");
      moves.push({ index, symbol, before, after: [...stack], action: "push", rule: `δ(q, (, ${top}) = (q, X${top})` });
    } else if (top === "X") {
      stack.pop();
      moves.push({ index, symbol, before, after: [...stack], action: "pop", rule: "δ(q, ), X) = (q, ε)" });
    } else {
      moves.push({ index, symbol, before, after: [...stack], action: "stuck", rule: "no rule for δ(q, ), Z)" });
      return {
        ok: true,
        moves,
        accepted: false,
        stopIndex: index,
        reason: `The ) at position ${index} has no ( to match: the stack only holds the bottom marker Z.`,
      };
    }
  }
  const open = stack.length - 1;
  return {
    ok: true,
    moves,
    accepted: open === 0,
    stopIndex: input.length,
    reason:
      open === 0
        ? "All input read and only Z is left: every ( was matched."
        : `All input read, but ${open} X ${open === 1 ? "is" : "are"} still on the stack: ${open} unmatched (.`,
  };
}

/**
 * PDA for { 0ⁿ1ⁿ : n ≥ 0 }: push X per 0 in state q0, pop per 1 in state q1.
 * Returns { ok, moves: [{ index, symbol, state, after, action }], accepted, reason }.
 */
export function runAnBn(input) {
  const bad = [...input].findIndex((c) => c !== "0" && c !== "1");
  if (bad !== -1) return { ok: false, index: bad, error: `"${input[bad]}" is not 0 or 1.` };
  const stack = ["Z"];
  let state = "q0";
  const moves = [];
  for (let index = 0; index < input.length; index++) {
    const c = input[index];
    if (c === "0" && state === "q0") {
      stack.push("X");
      moves.push({ index, symbol: c, state, after: [...stack], action: "push" });
    } else if (c === "1" && stack.at(-1) === "X") {
      state = "q1";
      stack.pop();
      moves.push({ index, symbol: c, state, after: [...stack], action: "pop" });
    } else {
      moves.push({ index, symbol: c, state, after: [...stack], action: "stuck" });
      return { ok: true, moves, accepted: false, reason: c === "0" ? "A 0 after the 1s started: no rule for that." : "More 1s than 0s: nothing left to pop." };
    }
  }
  const open = stack.length - 1;
  return { ok: true, moves, accepted: open === 0, reason: open === 0 ? "Every 0 was matched by a 1." : `${open} more 0s than 1s.` };
}

/**
 * Even-length palindromes over {0,1}: the PDA guesses the middle.
 * For each guess position, push the first half, then pop while matching the second half.
 * Returns [{ mid, firstHalf, secondHalf, accepted, failAt }].
 */
export function palindromeBranches(input) {
  const out = [];
  for (let mid = 0; mid <= input.length; mid++) {
    const first = input.slice(0, mid);
    const second = input.slice(mid);
    const stack = [...first];
    let failAt = -1;
    for (let k = 0; k < second.length; k++) {
      if (stack.pop() !== second[k]) {
        failAt = mid + k;
        break;
      }
    }
    const accepted = failAt === -1 && stack.length === 0;
    out.push({ mid, firstHalf: first, secondHalf: second, accepted, failAt, leftover: failAt === -1 ? stack.length : 0 });
  }
  return out;
}
