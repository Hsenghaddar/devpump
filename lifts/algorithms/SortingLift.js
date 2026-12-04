"use client";

import { useMemo, useState } from "react";
import { ArrowLeftRight, Crosshair, Gauge, Scale } from "lucide-react";
import LiftShell from "@/components/LiftShell";
import Scrubber from "@/components/labs/Scrubber";
import { getLift } from "@/lib/lifts";
import { SORTS, binarySearch, parseArray, traceSort } from "./sorting";

const PRESETS = ["5, 2, 9, 1, 5, 6", "8, 7, 6, 5, 4, 3, 2, 1", "1, 2, 3, 4, 5, 6, 7, 8", "3, 14, 1, 5, 9, 2, 6, 5, 3, 5"];

/* ---------- visuals ---------- */

export function Bars({ arr, ev, lo, hi, mid, found }) {
  const max = Math.max(...arr.map(Math.abs), 1);
  const sorted = new Set(ev?.sorted ?? []);
  return (
    <div className="flex h-48 items-end justify-center gap-1.5 px-2" role="img" aria-label={`Array: ${arr.join(", ")}`}>
      {arr.map((v, k) => {
        const active = ev && (k === ev.i || k === ev.j);
        const inRange = ev?.range ? k >= ev.range[0] && k <= ev.range[1] : true;
        const outside = lo !== undefined && (k < lo || k > hi);
        let bg = "#ffffff";
        if (sorted.has(k)) bg = "#7fd3a4";
        if (ev?.pivot === k || (ev?.type === "pivot" && k === ev.i)) bg = "#bd9fe0";
        if (active) bg = ev.type === "swap" ? "#f2c35e" : "#1595d1";
        if (mid === k) bg = found ? "#7fd3a4" : "#1595d1";
        return (
          <div key={k} className="flex w-full max-w-12 flex-col items-center gap-1" style={{ opacity: outside || !inRange ? 0.3 : 1 }}>
            <span className="font-mono text-xs font-bold text-ink">{v}</span>
            <div className="w-full rounded-t border-2 border-ink transition-all duration-200" style={{ height: `${Math.max(6, (Math.abs(v) / max) * 150)}px`, background: bg }} />
            <span className="font-mono text-[10px] text-muted">{k}</span>
          </div>
        );
      })}
    </div>
  );
}

function Compare({ rows }) {
  const max = Math.max(...rows.map((r) => r.compares), 1);
  return (
    <div className="space-y-1.5">
      {rows.map((r) => (
        <div key={r.k} className="flex items-center gap-2 text-sm">
          <span className={`w-28 shrink-0 font-bold ${r.hot ? "text-accent" : "text-ink"}`}>{SORTS[r.k].name}</span>
          <div className="h-6 flex-1 rounded border-2 border-ink bg-white">
            <div className={`h-full ${r.hot ? "bg-accent" : "bg-[var(--cat-algo)]"}`} style={{ width: `${(r.compares / max) * 100}%` }} />
          </div>
          <span className="w-28 shrink-0 font-mono text-xs text-ink">
            {r.compares} cmp · {r.writes} writes
          </span>
        </div>
      ))}
    </div>
  );
}

function BigO() {
  return (
    <div className="overflow-x-auto">
      <table className="w-full border-collapse text-left text-xs">
        <thead>
          <tr>
            {["algorithm", "best", "average", "worst", "extra space", "stable"].map((h) => (
              <th key={h} className="border-2 border-ink bg-panel-2 px-2 py-1 font-bold text-ink">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {Object.values(SORTS).map((s) => (
            <tr key={s.name}>
              <td className="border-2 border-ink px-2 py-1 font-bold">{s.name}</td>
              <td className="border-2 border-ink px-2 py-1 font-mono">{s.best}</td>
              <td className="border-2 border-ink px-2 py-1 font-mono">{s.avg}</td>
              <td className="border-2 border-ink px-2 py-1 font-mono">{s.worst}</td>
              <td className="border-2 border-ink px-2 py-1 font-mono">{s.space}</td>
              <td className="border-2 border-ink px-2 py-1">{s.stable ? "yes" : "no"}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/* ---------- lesson ---------- */

function buildLesson({ values, algo, run, target, search }) {
  const s = SORTS[algo];
  const n = values.length;
  const steps = [];
  const worlds = [];
  const meta = [];
  const push = (world, chip, step) => {
    steps.push(step);
    worlds.push(world);
    meta.push(chip);
  };
  const sortedInput = [...values].sort((a, b) => a - b);
  const reversed = [...sortedInput].reverse();
  const best = traceSort(algo, sortedInput);
  const worst = traceSort(algo, reversed);
  const all = Object.keys(SORTS).map((k) => ({ k, ...traceSort(k, values), hot: k === algo }));

  push(<Bars arr={values} />, { part: "Problem" }, {
    label: "Problem",
    tag: "problem",
    title: `Sort ${n} numbers. How much work is that?`,
    body: "Every comparison-based sort works by comparing pairs and moving values. The number of comparisons is how we measure speed independent of the computer.",
    keyIdea: "Big-O describes how the work grows as n grows, not how long one run takes.",
    changes: [`Input: ${values.join(", ")}`, `n = ${n}`],
  });
  push(<Bars arr={values} />, { part: s.name }, {
    label: "Idea",
    tag: "concept",
    title: s.name,
    body: s.idea,
    changes: [`Best ${s.best}`, `Average ${s.avg}`, `Worst ${s.worst}`],
  });
  push(<Bars arr={run.result} ev={run.events.at(-1)} />, { part: "Run", compares: run.compares, writes: run.writes }, {
    label: "Watch it",
    tag: "try it",
    title: `Watch ${s.name} on your array`,
    body: "Press play, or drag the slider. Blue = comparing, amber = swapping, purple = pivot, green = in its final place.",
    changes: [`${run.events.length} events`, `${run.compares} comparisons`, `${run.writes} writes`],
    stage: <Scrubber count={run.events.length} render={(i) => <Bars arr={run.events[i].arr} ev={run.events[i]} />} caption={(i) => run.events[i].note} />,
  });
  push(<Compare rows={all} />, { part: "Compare", compares: run.compares, writes: run.writes }, {
    label: "Compare",
    tag: "concept",
    title: "Same array, five algorithms",
    body: `On your input, ${all.reduce((a, b) => (b.compares < a.compares ? b : a)).k === algo ? `${s.name} did the fewest comparisons.` : `${SORTS[all.reduce((a, b) => (b.compares < a.compares ? b : a)).k].name} did the fewest comparisons.`} With only ${n} items the differences are small; at a million items, n² vs n log n is the difference between hours and a second.`,
    changes: all.map((r) => `${SORTS[r.k].name}: ${r.compares}`),
  });
  push(<Bars arr={reversed} />, { part: "Best vs worst", compares: worst.compares }, {
    label: "Best/worst",
    tag: "watch out",
    title: `${s.name}: sorted input ${best.compares} vs reversed ${worst.compares} comparisons`,
    body: algo === "quick" ? "Quicksort with the last item as pivot is at its worst on already-sorted data: every pivot is the extreme, so each split removes just one item. Real implementations pick a random or median pivot." : algo === "insertion" || algo === "bubble" ? "On already-sorted input this algorithm barely works, but reversed input forces the maximum number of moves." : "This algorithm does about the same work whatever the input order.",
    changes: [`Sorted input: ${best.compares} comparisons`, `Reversed input: ${worst.compares} comparisons`],
  });
  if (search) {
    search.probes.forEach((p, k) => {
      push(<Bars arr={run.result} lo={p.lo} hi={p.hi} mid={p.mid} found={p.dir === "found"} />, { part: "Binary search", probes: k + 1 }, {
        label: `Probe ${k + 1}`,
        tag: p.dir === "found" ? "recap" : "try it",
        title: p.dir === "found" ? `Found ${target} at index ${p.mid}` : `Look at the middle: ${p.value} ${p.dir === "right" ? "<" : ">"} ${target}`,
        body: k === 0 ? "Now that it's sorted, we can search fast: look at the middle and throw away the half that can't contain the target." : p.dir === "found" ? `${k + 1} probes instead of up to ${n} with a linear scan.` : `Discard the ${p.dir === "right" ? "left" : "right"} half.`,
        changes: [`Range [${p.lo}..${p.hi}]`, `mid = ${p.mid}`],
      });
    });
    if (!search.found)
      push(<Bars arr={run.result} />, { part: "Binary search", probes: search.probes.length }, {
        label: "Not found",
        tag: "watch out",
        title: `${target} isn't in the array`,
        body: `The range became empty after ${search.probes.length} probes, which proves it's absent. Binary search needs at most ⌈log₂(n+1)⌉ = ${Math.ceil(Math.log2(n + 1))} probes.`,
        changes: ["Range is empty"],
      });
  }
  push(<Bars arr={run.result} ev={run.events.at(-1)} />, { part: "Recap" }, {
    label: "Recap",
    tag: "recap",
    title: "Rep complete: sorting and searching",
    body: "Simple sorts are O(n²); merge sort and (usually) quicksort are O(n log n). Sorted data unlocks O(log n) binary search.",
    stage: <BigO />,
    changes: ["Measure algorithms by how work grows"],
  });

  const chips = (i) => {
    const m = meta[i];
    return [
      { Icon: Gauge, label: "Part", value: m.part, highlight: true },
      { Icon: Scale, label: "Comparisons", value: m.compares === undefined ? null : String(m.compares) },
      { Icon: ArrowLeftRight, label: "Writes", value: m.writes === undefined ? null : String(m.writes) },
      { Icon: Crosshair, label: "Probes", value: m.probes === undefined ? null : String(m.probes) },
    ];
  };
  return {
    lesson: {
      crumb: "Form check / Algorithms / Sorting",
      title: "How Sorting and Searching Work",
      subtitle: `${s.name} on ${values.join(", ")}${search ? `, then search for ${target}` : ""}.`,
      minutes: 8,
      level: "Beginner",
      legend: [
        { color: "#1595d1", label: "comparing" },
        { color: "#f2c35e", label: "swapping" },
        { color: "#7fd3a4", label: "final place / found" },
      ],
      learn: [
        { text: "Why we count comparisons", step: 0 },
        { text: `How ${s.name} works`, step: 2 },
        { text: "How algorithms compare on the same data", step: 3 },
        { text: "Best vs worst case", step: 4 },
        { text: "Why binary search is O(log n)", step: Math.min(5, steps.length - 1) },
      ],
      world: (i) => worlds[i],
    },
    steps: steps.map((st, i) => ({ ...st, chips: chips(i) })),
  };
}

/* ---------- lift ---------- */

export default function SortingLift() {
  const lift = getLift("sorting");
  const [text, setText] = useState(PRESETS[0]);
  const [algo, setAlgo] = useState("quick");
  const [targetText, setTargetText] = useState("6");
  const parsed = useMemo(() => parseArray(text), [text]);
  const run = useMemo(() => (parsed.ok ? traceSort(algo, parsed.values) : null), [parsed, algo]);
  const target = /^-?\d+$/.test(targetText.trim()) ? Number(targetText) : null;
  const search = useMemo(() => (run && target !== null ? binarySearch(run.result, target) : null), [run, target]);
  const lesson = useMemo(() => (run ? buildLesson({ values: parsed.values, algo, run, target, search }) : null), [run, parsed, algo, target, search]);
  const input = "w-full rounded-md border-2 border-ink bg-white px-3 py-2 font-mono outline-none focus:ring-4 focus:ring-accent-bright/30";

  return (
    <LiftShell lift={lift} lesson={lesson} formCheckDisabledReason={parsed.ok ? null : `Fix the array first: ${parsed.error}`} resetKey={`${text}|${algo}|${targetText}`}>
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)]">
        <div className="brut space-y-3 p-4">
          <label className="block text-sm font-semibold text-ink">
            Your array (up to 16 numbers)
            <input value={text} onChange={(e) => setText(e.target.value)} spellCheck={false} className={`mt-1 ${input}`} />
          </label>
          <div className="flex flex-wrap gap-1.5">
            {PRESETS.map((p) => (
              <button key={p} onClick={() => setText(p)} className={`brut-sm brut-press px-2 py-0.5 font-mono text-xs font-bold ${p === text ? "bg-ink text-white" : "bg-white text-ink"}`}>
                {p}
              </button>
            ))}
          </div>
          <fieldset>
            <legend className="text-sm font-semibold text-ink">Algorithm</legend>
            <div className="mt-1 grid grid-cols-2 gap-2 sm:grid-cols-3">
              {Object.entries(SORTS).map(([k, s]) => (
                <button key={k} onClick={() => setAlgo(k)} aria-pressed={algo === k} className={`brut-sm brut-press px-2 py-1.5 text-sm font-bold ${algo === k ? "bg-ink text-white" : "bg-white text-ink"}`}>
                  {s.name}
                </button>
              ))}
            </div>
          </fieldset>
          <label className="block text-sm font-semibold text-ink">
            Then binary-search for
            <input value={targetText} onChange={(e) => setTargetText(e.target.value)} className={`mt-1 w-28 ${input}`} />
          </label>
          {!parsed.ok && (
            <p role="alert" className="brut-sm bg-[#f4a3a3] px-3 py-2 text-sm font-semibold text-ink">
              {parsed.error}
            </p>
          )}
        </div>
        <div className="brut space-y-4 p-4">
          {run ? (
            <>
              <Scrubber key={`${text}|${algo}`} count={run.events.length} render={(i) => <Bars arr={run.events[i].arr} ev={run.events[i]} />} caption={(i) => run.events[i].note} speed={220} />
              <div className="flex flex-wrap gap-2 text-sm font-bold">
                <span className="brut-sm bg-white px-2 py-1">{run.compares} comparisons</span>
                <span className="brut-sm bg-white px-2 py-1">{run.writes} writes</span>
                {search && <span className={`brut-sm px-2 py-1 ${search.found ? "bg-[#7fd3a4]" : "bg-[#f4a3a3]"}`}>{target}: {search.found ? `found at ${search.index} in ${search.probes.length} probes` : `not found (${search.probes.length} probes)`}</span>}
              </div>
            </>
          ) : (
            <p className="text-sm text-muted">Enter an array to see it sorted.</p>
          )}
        </div>
      </div>
    </LiftShell>
  );
}
