// Pure page-replacement simulations. Frames start empty.

export const ALGORITHMS = {
  fifo: "FIFO",
  lru: "LRU",
  opt: "Optimal",
  clock: "Clock",
};

/** Parse "1, 2 3,1" into [1,2,3,1]. Returns { ok, refs } or { ok:false, error }. */
export function parseRefs(text) {
  const parts = text.split(/[\s,]+/).filter(Boolean);
  if (parts.some((p) => !/^\d+$/.test(p))) return { ok: false, error: "Use page numbers separated by commas or spaces, like 1, 2, 3." };
  if (parts.length > 30) return { ok: false, error: "Keep it to 30 references or fewer." };
  return { ok: true, refs: parts.map(Number) };
}

/**
 * Run one algorithm.
 * Returns { steps, faults, hits } where each step is
 * { ref, before, after, hit, victim, slot, pointer?, bits? }.
 * `after` is the frame contents by slot (null = empty).
 */
export function simulate(algorithm, refs, frameCount) {
  const frames = Array(frameCount).fill(null);
  const bits = Array(frameCount).fill(0);
  const loadedAt = Array(frameCount).fill(-1); // FIFO order
  const lastUsed = Array(frameCount).fill(-1); // LRU recency
  let pointer = 0;
  const steps = [];

  refs.forEach((ref, t) => {
    const before = [...frames];
    const beforeBits = [...bits];
    const beforePointer = pointer;
    let slot = frames.indexOf(ref);
    const hit = slot !== -1;
    let victim = null;

    if (hit) {
      lastUsed[slot] = t;
      bits[slot] = 1;
    } else {
      if (algorithm === "clock") {
        // Fill empties in pointer order too, so the pointer always moves on insertion.
        while (frames[pointer] !== null && bits[pointer] === 1) {
          bits[pointer] = 0;
          pointer = (pointer + 1) % frameCount;
        }
        slot = pointer;
        pointer = (pointer + 1) % frameCount;
      } else {
        slot = frames.indexOf(null);
        if (slot === -1) {
          if (algorithm === "fifo") slot = argMin(loadedAt);
          else if (algorithm === "lru") slot = argMin(lastUsed);
          else slot = optimalVictim(frames, refs, t);
        }
      }
      victim = frames[slot];
      frames[slot] = ref;
      loadedAt[slot] = t;
      lastUsed[slot] = t;
      bits[slot] = 1;
    }
    steps.push({
      ref,
      before,
      after: [...frames],
      hit,
      victim,
      slot,
      ...(algorithm === "clock" ? { pointerBefore: beforePointer, pointer, bitsBefore: beforeBits, bits: [...bits] } : {}),
    });
  });

  const faults = steps.filter((s) => !s.hit).length;
  return { steps, faults, hits: steps.length - faults };
}

function argMin(arr) {
  return arr.reduce((best, v, i) => (v < arr[best] ? i : best), 0);
}

/** Evict the page used furthest in the future (or never again). Ties go to the lowest slot. */
function optimalVictim(frames, refs, t) {
  let best = 0;
  let bestNext = -1;
  frames.forEach((page, i) => {
    const next = refs.indexOf(page, t + 1);
    const dist = next === -1 ? Infinity : next;
    if (dist > bestNext) {
      bestNext = dist;
      best = i;
    }
  });
  return best;
}
