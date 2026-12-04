// Sorting and searching traces. Every algorithm records compare/swap/write events
// with a snapshot of the array, so the visual and the counts come from one run.

export const SORTS = {
  bubble: { name: "Bubble sort", best: "O(n)", avg: "O(n²)", worst: "O(n²)", space: "O(1)", stable: true, idea: "Sweep left to right swapping neighbours that are out of order. After each pass the largest remaining value has bubbled to the end." },
  insertion: { name: "Insertion sort", best: "O(n)", avg: "O(n²)", worst: "O(n²)", space: "O(1)", stable: true, idea: "Grow a sorted prefix: take the next value and shift bigger ones right until it fits. Great on nearly-sorted data." },
  selection: { name: "Selection sort", best: "O(n²)", avg: "O(n²)", worst: "O(n²)", space: "O(1)", stable: false, idea: "Find the smallest remaining value and swap it into the next position. Always the same number of comparisons." },
  merge: { name: "Merge sort", best: "O(n log n)", avg: "O(n log n)", worst: "O(n log n)", space: "O(n)", stable: true, idea: "Split in half, sort each half, then merge the two sorted halves by repeatedly taking the smaller front item." },
  quick: { name: "Quicksort", best: "O(n log n)", avg: "O(n log n)", worst: "O(n²)", space: "O(log n)", stable: false, idea: "Pick a pivot (here: the last item), move smaller values left of it, then sort each side. Worst case when the pivot is always the extreme." },
};

export function parseArray(text, max = 16) {
  const parts = text.split(/[\s,]+/).filter(Boolean);
  if (!parts.length) return { ok: false, error: "Enter some numbers, like 5, 2, 9, 1." };
  if (parts.some((p) => !/^-?\d+$/.test(p))) return { ok: false, error: "Use whole numbers separated by commas." };
  if (parts.length > max) return { ok: false, error: `Use ${max} numbers or fewer so the trace stays readable.` };
  const values = parts.map(Number);
  if (values.some((v) => Math.abs(v) > 999)) return { ok: false, error: "Keep numbers between -999 and 999." };
  return { ok: true, values };
}

/** Returns { events: [{ type, i, j, arr, note, sorted? }], compares, writes, result }. */
export function traceSort(kind, input) {
  const a = [...input];
  const events = [];
  let compares = 0;
  let writes = 0;
  const sortedSet = new Set();
  const ev = (type, i, j, note, extra = {}) => events.push({ type, i, j, arr: [...a], note, sorted: [...sortedSet], ...extra });
  const cmp = (i, j) => {
    compares++;
    ev("compare", i, j, `compare ${a[i]} and ${a[j]}`);
    return a[i] > a[j];
  };
  const swap = (i, j) => {
    if (i === j) return;
    [a[i], a[j]] = [a[j], a[i]];
    writes += 2;
    ev("swap", i, j, `swap → ${a[i]} and ${a[j]}`);
  };
  const n = a.length;
  if (kind === "bubble") {
    for (let end = n - 1; end > 0; end--) {
      let swapped = false;
      for (let i = 0; i < end; i++) if (cmp(i, i + 1)) (swap(i, i + 1), (swapped = true));
      sortedSet.add(end);
      ev("mark", end, null, `${a[end]} is in its final place`);
      if (!swapped) {
        for (let k = 0; k < end; k++) sortedSet.add(k);
        ev("mark", null, null, "no swaps this pass: already sorted, stop early");
        break;
      }
    }
  } else if (kind === "insertion") {
    sortedSet.add(0);
    for (let i = 1; i < n; i++) {
      let j = i;
      while (j > 0 && cmp(j - 1, j)) {
        swap(j - 1, j);
        j--;
      }
      for (let k = 0; k <= i; k++) sortedSet.add(k);
      ev("mark", j, null, `first ${i + 1} items are sorted`);
    }
  } else if (kind === "selection") {
    for (let i = 0; i < n - 1; i++) {
      let min = i;
      for (let j = i + 1; j < n; j++) if (cmp(min, j)) min = j;
      swap(i, min);
      sortedSet.add(i);
      ev("mark", i, null, `smallest remaining (${a[i]}) placed at ${i}`);
    }
  } else if (kind === "merge") {
    const sort = (lo, hi) => {
      if (hi - lo < 1) return;
      const mid = (lo + hi) >> 1;
      sort(lo, mid);
      sort(mid + 1, hi);
      const left = a.slice(lo, mid + 1);
      const right = a.slice(mid + 1, hi + 1);
      let i = 0;
      let j = 0;
      let k = lo;
      while (i < left.length && j < right.length) {
        compares++;
        ev("compare", lo + i, mid + 1 + j, `merge [${lo}..${mid}] with [${mid + 1}..${hi}]: compare ${left[i]} and ${right[j]}`, { range: [lo, hi] });
        a[k++] = left[i] <= right[j] ? left[i++] : right[j++];
        writes++;
      }
      while (i < left.length) (a[k++] = left[i++]), writes++;
      while (j < right.length) (a[k++] = right[j++]), writes++;
      ev("write", lo, hi, `merged [${lo}..${hi}]: ${a.slice(lo, hi + 1).join(", ")}`, { range: [lo, hi] });
    };
    sort(0, n - 1);
  } else {
    const sort = (lo, hi) => {
      if (lo >= hi) {
        if (lo === hi) sortedSet.add(lo);
        return;
      }
      ev("pivot", hi, null, `pivot = ${a[hi]} (last item of [${lo}..${hi}])`, { range: [lo, hi] });
      let p = lo;
      for (let j = lo; j < hi; j++) {
        compares++;
        ev("compare", j, hi, `is ${a[j]} < pivot ${a[hi]}?`, { range: [lo, hi], pivot: hi });
        if (a[j] < a[hi]) swap(p++, j);
      }
      swap(p, hi);
      sortedSet.add(p);
      ev("mark", p, null, `pivot ${a[p]} lands at ${p}: everything left is smaller`, { range: [lo, hi] });
      sort(lo, p - 1);
      sort(p + 1, hi);
    };
    sort(0, n - 1);
  }
  for (let k = 0; k < n; k++) sortedSet.add(k);
  ev("done", null, null, "sorted");
  return { events, compares, writes, result: [...a] };
}

/** Binary search on a sorted array. Returns { probes: [{ lo, hi, mid, value, dir }], found, index }. */
export function binarySearch(arr, target) {
  let lo = 0;
  let hi = arr.length - 1;
  const probes = [];
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    const dir = arr[mid] === target ? "found" : arr[mid] < target ? "right" : "left";
    probes.push({ lo, hi, mid, value: arr[mid], dir });
    if (dir === "found") return { probes, found: true, index: mid };
    if (dir === "right") lo = mid + 1;
    else hi = mid - 1;
  }
  return { probes, found: false, index: -1 };
}
