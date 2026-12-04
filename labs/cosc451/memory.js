// Contiguous allocation and base/limit relocation (pure functions).

/** Parse "120, 480 210" into numbers > 0. */
export function parseSizes(text, max = 12) {
  const parts = text.split(/[\s,]+/).filter(Boolean);
  if (!parts.length) return { ok: false, error: "Enter at least one size." };
  if (parts.some((p) => !/^\d+$/.test(p) || Number(p) === 0)) return { ok: false, error: "Sizes must be whole numbers above 0, separated by commas." };
  if (parts.length > max) return { ok: false, error: `Use ${max} values or fewer.` };
  return { ok: true, values: parts.map(Number) };
}

/**
 * Place each request into the free holes with first, best or worst fit.
 * Holes shrink as they're used. Returns { steps: [{ request, hole, before, after, reason }], failed: [request] }.
 */
export function allocate(strategy, holes, requests) {
  const free = [...holes];
  const steps = [];
  const failed = [];
  for (const request of requests) {
    const before = [...free];
    const fits = free.map((h, i) => ({ h, i })).filter((x) => x.h >= request);
    let pick = null;
    if (fits.length) {
      if (strategy === "first") pick = fits[0];
      else if (strategy === "best") pick = fits.reduce((a, b) => (b.h < a.h ? b : a));
      else pick = fits.reduce((a, b) => (b.h > a.h ? b : a));
    }
    if (pick) free[pick.i] -= request;
    else failed.push(request);
    steps.push({ request, hole: pick ? pick.i : null, before, after: [...free], fits: fits.map((f) => f.i) });
  }
  const totalFree = free.reduce((a, b) => a + b, 0);
  return { steps, failed, free, totalFree, largest: Math.max(...free) };
}

/** Base/limit check: logical address → physical, or a trap. */
export function relocate(base, limit, logical) {
  if (logical < 0 || logical >= limit) return { ok: false, trap: true };
  return { ok: true, physical: base + logical };
}
