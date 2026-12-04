"use client";

import { useMemo, useState } from "react";
import { BookOpen, CircleAlert, CircleCheck, Percent } from "lucide-react";
import LabShell, { LabPanel } from "@/components/labs/LabShell";
import { ALGORITHMS, parseRefs, simulate } from "./replacement";

const BELADY = [1, 2, 3, 4, 1, 2, 5, 1, 2, 3, 4, 5];

/* ---------- visuals ---------- */

/** Frames × time grid. Columns up to `upto` are filled; `upto` is highlighted. */
export function ReplacementGrid({ refs, run, frames, algorithm, upto = refs.length - 1 }) {
  return (
    <div className="overflow-x-auto">
      <table className="border-collapse text-center font-mono text-sm" aria-label={`${ALGORITHMS[algorithm]} with ${frames} frames`}>
        <thead>
          <tr>
            <th className="label-mono px-2 text-left font-bold text-ink">ref</th>
            {refs.map((r, t) => (
              <th key={t} className={`min-w-9 border-2 border-ink px-1.5 py-1 ${t === upto ? "bg-ink text-white" : "bg-panel-2 text-ink"}`}>
                {r}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {Array.from({ length: frames }, (_, f) => (
            <tr key={f}>
              <th className="label-mono px-2 text-left font-bold text-muted">F{f}</th>
              {run.steps.map((s, t) => {
                const visible = t <= upto;
                const loaded = visible && !s.hit && s.slot === f;
                const page = visible ? s.after[f] : null;
                const bit = algorithm === "clock" && visible ? s.bits[f] : null;
                const ptr = algorithm === "clock" && visible && s.pointer === f;
                return (
                  <td
                    key={t}
                    className={`border-2 border-ink px-1.5 py-1 font-bold ${loaded ? "bg-[var(--cat-time)]" : visible && s.hit && s.slot === f ? "bg-[#7fd3a4]" : "bg-white"} ${t === upto ? "outline outline-2 outline-accent" : ""}`}
                  >
                    {page ?? ""}
                    {bit !== null && page !== null && <sup className="ml-0.5 text-[9px] text-muted">{bit}</sup>}
                    {ptr && <span className="ml-0.5 text-[9px] text-accent">◂</span>}
                  </td>
                );
              })}
            </tr>
          ))}
          <tr>
            <th className="label-mono px-2 text-left font-bold text-ink">result</th>
            {run.steps.map((s, t) => (
              <td key={t} className={`px-1 py-1 text-[11px] font-bold ${t > upto ? "text-transparent" : s.hit ? "text-good" : "text-bad"}`}>
                {s.hit ? "hit" : "F"}
              </td>
            ))}
          </tr>
        </tbody>
      </table>
      <p className="mt-2 text-xs text-muted">
        Amber = page just loaded (fault) · green = hit{algorithm === "clock" ? " · small number = reference bit · ◂ = clock hand" : ""}
      </p>
    </div>
  );
}

function FaultBars({ counts, highlight }) {
  const max = Math.max(...Object.values(counts), 1);
  return (
    <div className="space-y-2">
      {Object.entries(counts).map(([k, v]) => (
        <div key={k} className="flex items-center gap-3">
          <span className="w-20 text-sm font-bold text-ink">{ALGORITHMS[k] ?? k}</span>
          <div className="h-7 flex-1 rounded border-2 border-ink bg-white">
            <div className={`h-full ${k === highlight ? "bg-accent" : "bg-[var(--cat-security)]"}`} style={{ width: `${(v / max) * 100}%` }} />
          </div>
          <span className="w-16 font-mono text-sm font-bold text-ink">{v} faults</span>
        </div>
      ))}
    </div>
  );
}

function FaultSteps({ active }) {
  const list = [
    "CPU references the page; the page table says “not present”",
    "Trap to the OS (page fault)",
    "OS checks the reference is legal, then finds a free frame (or picks a victim)",
    "Read the page from disk into the frame (write the victim back first if it's dirty)",
    "Update the page table: frame number, present = 1",
    "Restart the instruction that faulted",
  ];
  return (
    <ol className="space-y-1.5">
      {list.map((s, i) => (
        <li key={s} className={`brut-sm flex gap-2 px-3 py-1.5 text-sm ${i <= active ? "bg-[var(--cat-security)] font-semibold text-ink" : "bg-white text-muted"}`}>
          <span className="font-mono font-bold">{i + 1}</span> {s}
        </li>
      ))}
    </ol>
  );
}

const reasonFor = (algorithm, s, t, refs, run) => {
  if (s.hit) return algorithm === "lru" ? `${s.ref} is already in a frame: hit. LRU marks it as just used.` : algorithm === "clock" ? `${s.ref} is in a frame: hit. Its reference bit is set to 1.` : `${s.ref} is already in a frame: hit. FIFO order doesn't change.`;
  if (s.victim === null) return `${s.ref} isn't loaded and there's an empty frame: page fault, load it into F${s.slot}.`;
  if (algorithm === "fifo") return `Fault. All frames full, so evict the page loaded earliest: ${s.victim}.`;
  if (algorithm === "lru") return `Fault. Evict the page used least recently: ${s.victim}.`;
  if (algorithm === "opt") {
    const next = refs.indexOf(s.victim, t + 1);
    return `Fault. Evict the page needed furthest in the future: ${s.victim} (${next === -1 ? "never used again" : `next used at step ${next + 1}`}).`;
  }
  const prev = t ? run.steps[t - 1] : null;
  return `Fault. The hand sweeps from F${prev?.pointer ?? 0}, clearing reference bits that are 1, and evicts ${s.victim}, the first page with bit 0.`;
};

/* ---------- lesson ---------- */

function buildChapter({ refs, frames, algorithm, run, counts }) {
  const steps = [];
  const worlds = [];
  const meta = [];
  const starts = {};
  const push = (part, world, chip, step) => {
    if (starts[part] === undefined) starts[part] = steps.length;
    steps.push(step);
    worlds.push(world);
    meta.push({ part, ...chip });
  };
  const name = ALGORITHMS[algorithm];

  push("1 · Demand paging", <FaultSteps active={-1} />, {}, {
    label: "Why",
    tag: "problem",
    title: "Programs are bigger than the RAM they get",
    body: "Most of a program sits unused at any moment. Demand paging loads a page only when it's first touched. Pages not in RAM are marked present = 0 in the page table and live on disk.",
    keyIdea: "Virtual memory lets a process use more memory than it has frames, at the cost of occasional page faults.",
    changes: ["Load pages lazily, on first use", "present bit = in RAM right now"],
  });

  push("2 · Page fault", <FaultSteps active={5} />, {}, {
    label: "Handling",
    tag: "concept",
    title: "What happens on a page fault",
    body: "A page fault isn't an error. It's the OS doing its job: load the missing page and try again. It is slow, though: a disk read takes millions of times longer than a memory access.",
    changes: ["6 steps, ending in a restart", "A dirty victim must be written back first"],
  });

  push("3 · Your string", <ReplacementGrid refs={refs} run={run} frames={frames} algorithm={algorithm} upto={-1} />, { faults: 0, hits: 0 }, {
    label: "Setup",
    tag: "try it",
    title: `${name} with ${frames} frames on ${refs.join(", ")}`,
    body: "When all frames are full and a new page is needed, a replacement algorithm picks the victim. Frames start empty, so the first few references always fault.",
    changes: [`${refs.length} references`, `${frames} frames`, `Algorithm: ${name}`],
  });

  run.steps.forEach((s, t) => {
    const done = run.steps.slice(0, t + 1);
    const faults = done.filter((x) => !x.hit).length;
    push("3 · Your string", <ReplacementGrid refs={refs} run={run} frames={frames} algorithm={algorithm} upto={t} />, { faults, hits: t + 1 - faults }, {
      label: `${s.ref}${s.hit ? "" : " F"}`,
      tag: s.hit ? "try it" : "watch out",
      title: `Reference ${s.ref}: ${s.hit ? "hit" : "page fault"}`,
      body: reasonFor(algorithm, s, t, refs, run),
      changes: [
        `Frames: ${s.after.map((p) => p ?? "–").join(" | ")}`,
        s.victim !== null ? `Evicted ${s.victim}` : s.hit ? "Nothing evicted" : "Filled an empty frame",
      ],
    });
  });

  push("4 · Compare", <FaultBars counts={counts} highlight={algorithm} />, { faults: run.faults, hits: run.hits }, {
    label: "Compare",
    tag: "concept",
    title: "Same string, four algorithms",
    body: "Optimal (evict the page used furthest in the future) is the best possible, but it needs to know the future, so it's only a yardstick. LRU approximates it by looking at the past. Clock approximates LRU cheaply with one bit per frame.",
    keyIdea: "Hits + faults always equals the number of references.",
    changes: Object.entries(counts).map(([k, v]) => `${ALGORITHMS[k]}: ${v} faults`),
  });

  const b3 = simulate("fifo", BELADY, 3);
  const b4 = simulate("fifo", BELADY, 4);
  push("5 · Belady", <FaultBars counts={{ "3 frames": b3.faults, "4 frames": b4.faults }} />, {}, {
    label: "Belady",
    tag: "watch out",
    title: `Belady's anomaly: more frames, more faults (${b3.faults} → ${b4.faults})`,
    body: `On ${BELADY.join(", ")}, FIFO faults ${b3.faults} times with 3 frames but ${b4.faults} times with 4. LRU and Optimal never do this: they're “stack algorithms”, where the pages kept with n frames are always kept with n+1.`,
    changes: [`FIFO, 3 frames: ${b3.faults}`, `FIFO, 4 frames: ${b4.faults}`, `LRU, 3 → 4 frames: ${simulate("lru", BELADY, 3).faults} → ${simulate("lru", BELADY, 4).faults}`],
  });

  push("6 · Global vs local", <FaultBars counts={counts} highlight={algorithm} />, {}, {
    label: "Scope",
    tag: "concept",
    title: "Global vs local replacement",
    body: "Global replacement can take a victim frame from any process, which gives better throughput, but one process's behaviour affects another's. Local replacement only evicts from the faulting process's own frames: more predictable, but a process can't grow when it needs to.",
    changes: ["Global: victims from anyone", "Local: victims from yourself"],
  });

  push("7 · Thrashing", <FaultSteps active={3} />, {}, {
    label: "Thrashing",
    tag: "watch out",
    title: "Thrashing: busy paging, no real work",
    body: "If processes get fewer frames than their working set (the pages they're actively using), almost every reference faults. The CPU sits idle waiting on disk; a naive scheduler sees low CPU use and admits even more processes, which makes it worse.",
    keyIdea: "Fix thrashing by giving each process its working set, or by running fewer processes.",
    changes: ["Too few frames → faults on almost every reference", "Cure: working sets, fault-frequency control"],
  });

  push("Recap", <FaultBars counts={counts} highlight={algorithm} />, {}, {
    label: "Recap",
    tag: "recap",
    title: "Chapter recap: Virtual Memory",
    body: (
      <ol className="list-decimal space-y-1 pl-5">
        <li>Demand paging loads pages on first use; present = 0 means on disk.</li>
        <li>A page fault traps to the OS, loads the page and restarts the instruction.</li>
        <li>FIFO, LRU, Optimal and Clock pick victims differently; Optimal is the yardstick.</li>
        <li>FIFO can suffer Belady's anomaly; LRU and Optimal can't.</li>
        <li>Too few frames per process leads to thrashing.</li>
      </ol>
    ),
    changes: ["Next chapter: Deadlocks"],
  });

  const chips = (i) => {
    const m = meta[i];
    return [
      { Icon: BookOpen, label: "Part", value: m.part, highlight: true },
      { Icon: CircleAlert, label: "Faults", value: m.faults === undefined ? null : String(m.faults), tone: m.faults ? "bad" : undefined },
      { Icon: CircleCheck, label: "Hits", value: m.hits === undefined ? null : String(m.hits), tone: m.hits ? "good" : undefined },
      { Icon: Percent, label: "Fault rate", value: m.faults === undefined || !(m.faults + m.hits) ? null : `${Math.round((m.faults / (m.faults + m.hits)) * 100)}%` },
    ];
  };

  return {
    lesson: {
      crumb: "COSC 451 / Chapter 6",
      title: "Virtual Memory",
      subtitle: `Demand paging and page replacement, with ${name} on your reference string.`,
      minutes: 16,
      level: "Core",
      legend: [
        { color: "#f2c35e", label: "fault / loaded" },
        { color: "#7fd3a4", label: "hit" },
        { color: "#0b6f9e", label: "current" },
      ],
      learn: [
        { text: "Explain demand paging", step: 0 },
        { text: "List the steps of a page fault", step: starts["2 · Page fault"] },
        { text: `Trace ${name} by hand`, step: starts["3 · Your string"] + 1 },
        { text: "Compare FIFO, LRU, Optimal and Clock", step: starts["4 · Compare"] },
        { text: "Recognise Belady's anomaly and thrashing", step: starts["7 · Thrashing"] },
      ],
      world: (i) => worlds[i],
    },
    steps: steps.map((s, i) => ({ ...s, chips: chips(i) })),
  };
}

/* ---------- lab ---------- */

export default function VirtualMemoryLab({ program, course, lesson }) {
  const [refsText, setRefsText] = useState("1, 2, 3, 1, 4, 2, 5, 1");
  const [frames, setFrames] = useState(3);
  const [algorithm, setAlgorithm] = useState("lru");
  const [guess, setGuess] = useState({ key: null, text: "" });

  const parsed = useMemo(() => parseRefs(refsText), [refsText]);
  const framesOk = Number.isInteger(frames) && frames >= 1 && frames <= 7;
  const ok = parsed.ok && framesOk && parsed.refs.length > 0;
  const all = useMemo(
    () => (parsed.ok && framesOk ? Object.fromEntries(Object.keys(ALGORITHMS).map((k) => [k, simulate(k, parsed.refs, frames)])) : null),
    [parsed, frames, framesOk]
  );
  const counts = all ? Object.fromEntries(Object.entries(all).map(([k, r]) => [k, r.faults])) : null;
  const run = all?.[algorithm];
  const key = `${refsText}|${frames}|${algorithm}`;
  const guessText = guess.key === key ? guess.text : "";
  const built = useMemo(() => (ok ? buildChapter({ refs: parsed.refs, frames, algorithm, run, counts }) : null), [ok, parsed, frames, algorithm, run, counts]);
  const reason = !parsed.ok ? parsed.error : !framesOk ? "Frames must be a whole number from 1 to 7." : !parsed.refs.length ? "Enter at least one page reference." : null;
  const revealed = guessText !== "" && run;

  return (
    <LabShell program={program} course={course} lesson={lesson} built={built} disabledReason={reason} resetKey={key}>
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)]">
        <LabPanel title="Your reference string">
          <label className="block text-sm font-semibold text-ink">
            Page references (up to 30)
            <input value={refsText} onChange={(e) => setRefsText(e.target.value)} spellCheck={false} className="mt-1 w-full rounded-md border-2 border-ink bg-white px-3 py-2 font-mono outline-none focus:ring-4 focus:ring-accent-bright/30" />
          </label>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {["1, 2, 3, 1, 4, 2, 5, 1", BELADY.join(", "), "7, 7, 7, 7", "7, 0, 1, 2, 0, 3, 0, 4, 2, 3"].map((p) => (
              <button key={p} onClick={() => setRefsText(p)} className={`brut-sm brut-press px-2 py-0.5 font-mono text-xs font-bold ${p === refsText ? "bg-ink text-white" : "bg-white text-ink"}`}>
                {p}
              </button>
            ))}
          </div>
          <label className="mt-3 block text-sm font-semibold text-ink">
            Frames
            <input
              type="number"
              min={1}
              max={7}
              value={Number.isNaN(frames) ? "" : frames}
              onChange={(e) => setFrames(e.target.value === "" ? NaN : Number(e.target.value))}
              className="mt-1 w-24 rounded-md border-2 border-ink bg-white px-3 py-2 font-mono outline-none focus:ring-4 focus:ring-accent-bright/30"
            />
          </label>
          <fieldset className="mt-3">
            <legend className="text-sm font-semibold text-ink">Algorithm</legend>
            <div className="mt-1 grid grid-cols-4 gap-2">
              {Object.entries(ALGORITHMS).map(([k, label]) => (
                <button key={k} onClick={() => setAlgorithm(k)} aria-pressed={algorithm === k} className={`brut-sm brut-press px-2 py-1.5 text-sm font-bold ${algorithm === k ? "bg-ink text-white" : "bg-white text-ink"}`}>
                  {label}
                </button>
              ))}
            </div>
          </fieldset>
          {reason ? (
            <p role="alert" className="brut-sm mt-3 bg-[#f4a3a3] px-3 py-2 text-sm font-semibold text-ink">
              {reason}
            </p>
          ) : (
            <label className="mt-4 block text-sm font-semibold text-ink">
              Predict: how many page faults will {ALGORITHMS[algorithm]} have?
              <input
                value={guessText}
                onChange={(e) => setGuess({ key, text: e.target.value })}
                inputMode="numeric"
                className="mt-1 w-24 rounded-md border-2 border-ink bg-white px-3 py-2 font-mono outline-none focus:ring-4 focus:ring-accent-bright/30"
              />
              {revealed && (
                <span role="status" className={`brut-sm ml-2 inline-block px-3 py-1.5 text-sm font-bold text-ink ${Number(guessText) === run.faults ? "bg-[#7fd3a4]" : "bg-white"}`}>
                  {Number(guessText) === run.faults ? "Correct" : `It's ${run.faults}`}
                </span>
              )}
            </label>
          )}
        </LabPanel>
        <LabPanel title={revealed ? `${ALGORITHMS[algorithm]}: ${run.faults} faults, ${run.hits} hits` : "Result (make a prediction to reveal)"}>
          {ok && revealed ? (
            <div className="space-y-5">
              <ReplacementGrid refs={parsed.refs} run={run} frames={frames} algorithm={algorithm} />
              <FaultBars counts={counts} highlight={algorithm} />
            </div>
          ) : (
            <p className="text-sm text-body">Type your guess for the number of faults. Then the full table and a comparison of all four algorithms appear here.</p>
          )}
        </LabPanel>
      </div>
    </LabShell>
  );
}
