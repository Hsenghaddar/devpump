"use client";

import { useMemo, useState } from "react";
import { motion } from "framer-motion";
import { Boxes, ListOrdered, Ruler, Timer } from "lucide-react";
import LiftShell from "@/components/LiftShell";
import { getLift } from "@/lib/lifts";
import { BUCKETS, STRUCTURES, bstHeight, runOps } from "./structures";

const PRESETS = {
  stack: "push 3\npush 7\npush 1\npop\npeek\npush 9\npop\npop\npop\npop",
  queue: "enqueue Sam\nenqueue Lina\nenqueue Omar\ndequeue\npeek\nenqueue Maya\ndequeue",
  bst: "insert 8\ninsert 3\ninsert 10\ninsert 1\ninsert 6\ninsert 14\ninsert 4\ninsert 7\nsearch 7\nsearch 5\ndelete 3",
  hash: "put cat 1\nput dog 2\nput act 3\nput 15 x\nput 8 y\nget act\nget bird\nremove cat",
};
const INK = "#102a3a";

/* ---------- visuals ---------- */

function Linear({ kind, items, touched, removed }) {
  const vertical = kind === "stack";
  return (
    <div className="flex flex-col items-center gap-2 py-2">
      <div className={`flex ${vertical ? "min-h-48 w-28 flex-col-reverse rounded-b-md border-2 border-t-0" : "min-h-14 w-full max-w-md flex-row rounded-md border-2"} items-stretch gap-1 border-ink bg-white p-1.5`}>
        {items.map((v, i) => (
          <motion.div
            key={`${i}-${v}`}
            initial={{ opacity: 0, scale: 0.7 }}
            animate={{ opacity: 1, scale: 1 }}
            className={`flex ${vertical ? "h-9" : "h-10 min-w-12 flex-1"} items-center justify-center rounded border-2 border-ink font-mono font-bold text-ink ${i === touched ? "bg-[var(--cat-security)]" : "bg-white"}`}
          >
            {v}
          </motion.div>
        ))}
        {!items.length && <span className="m-auto text-sm text-muted">empty</span>}
      </div>
      <div className="label-mono text-[11px] font-bold text-muted">
        {kind === "stack" ? "↑ top" : "front ← · → back"}
        {removed !== undefined && <span className="ml-3 text-accent">removed {removed}</span>}
      </div>
    </div>
  );
}

function Tree({ root, path = [], touched }) {
  const nodes = [];
  let leaf = 0;
  const place = (n, depth) => {
    if (!n) return null;
    const l = place(n.left, depth + 1);
    const me = { n, depth, x: 0, l, r: null };
    me.x = leaf++;
    me.r = place(n.right, depth + 1);
    nodes.push(me);
    return me;
  };
  place(root, 0);
  if (!nodes.length) return <p className="py-10 text-center text-sm text-muted">empty tree</p>;
  const W = leaf;
  const D = Math.max(...nodes.map((p) => p.depth)) + 1;
  const sx = (x) => 24 + x * 46;
  const sy = (d) => 24 + d * 56;
  return (
    <svg viewBox={`0 0 ${W * 46 + 2} ${D * 56 + 4}`} className="mx-auto block h-auto w-full" style={{ maxWidth: Math.min(W * 70, 600) }} role="img" aria-label="Binary search tree">
      {nodes.flatMap((p) => [p.l, p.r].filter(Boolean).map((c) => <line key={`${p.n.value}-${c.n.value}`} x1={sx(p.x)} y1={sy(p.depth)} x2={sx(c.x)} y2={sy(c.depth)} stroke={INK} strokeWidth={2} />))}
      {nodes.map((p) => {
        const onPath = path.includes(p.n.value);
        const hot = p.n.value === touched;
        return (
          <g key={p.n.value}>
            <circle cx={sx(p.x)} cy={sy(p.depth)} r={17} fill={hot ? "#0b6f9e" : onPath ? "#f2c35e" : "#fff"} stroke={INK} strokeWidth={2.5} />
            <text x={sx(p.x)} y={sy(p.depth) + 5} textAnchor="middle" fontSize="13" fontWeight="800" fill={hot ? "#fff" : INK} className="iso-text">
              {p.n.value}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

function Buckets({ buckets, hot }) {
  return (
    <div className="space-y-1 py-2">
      {buckets.map((chain, i) => (
        <div key={i} className="flex items-center gap-2">
          <span className={`w-8 rounded border-2 border-ink text-center font-mono text-sm font-bold ${i === hot ? "bg-accent text-white" : "bg-panel-2 text-ink"}`}>{i}</span>
          <div className="flex flex-wrap items-center gap-1">
            {chain.map((e, k) => (
              <span key={e.key} className="flex items-center gap-1">
                {k > 0 && <span className="font-bold text-ink">→</span>}
                <span className={`brut-sm px-2 py-0.5 font-mono text-xs font-bold ${i === hot ? "bg-[var(--cat-security)]" : "bg-white"} text-ink`}>
                  {e.key}: {e.value}
                </span>
              </span>
            ))}
            {!chain.length && <span className="text-xs text-muted">—</span>}
          </div>
        </div>
      ))}
    </div>
  );
}

function View({ kind, state, step }) {
  if (kind === "bst") return <Tree root={state.root} path={step?.path} touched={step?.touched} />;
  if (kind === "hash") return <Buckets buckets={state.buckets} hot={step?.bucket} />;
  return <Linear kind={kind} items={state.items} touched={step?.touched} removed={step?.removed} />;
}

/* ---------- lesson ---------- */

function buildLesson(kind, run) {
  const S = STRUCTURES[kind];
  const steps = [];
  const worlds = [];
  const meta = [];
  const push = (world, chip, step) => {
    steps.push(step);
    worlds.push(world);
    meta.push(chip);
  };
  const size = (st) => (kind === "bst" ? countNodes(st.root) : kind === "hash" ? st.buckets.reduce((a, b) => a + b.length, 0) : st.items.length);
  push(<View kind={kind} state={run.steps[0].before} />, { part: S.name, size: 0 }, {
    label: S.name,
    tag: "concept",
    title: `${S.name}: the rule`,
    body: S.idea,
    keyIdea: kind === "bst" ? "Search cost = the tree's height: log n if balanced, n if it degenerates into a line." : kind === "hash" ? "Load factor (items ÷ buckets) decides how long chains get." : "All operations touch only one end, so they're O(1).",
    changes: Object.entries(S.big).map(([op, c]) => `${op}: ${c}`),
  });
  run.steps.forEach((s) => {
    push(<View kind={kind} state={s.state} step={s} />, { part: "Operations", size: size(s.state), height: kind === "bst" ? bstHeight(s.state.root) : undefined, op: s.line }, {
      label: s.line.split(" ").slice(0, 2).join(" "),
      tag: s.warn ? "watch out" : "try it",
      title: s.line,
      body: s.text,
      changes: [`Size: ${size(s.state)}`, ...(kind === "bst" ? [`Height: ${bstHeight(s.state.root)}`] : []), ...(kind === "hash" ? [`Load factor: ${(size(s.state) / BUCKETS).toFixed(2)}`] : [])],
    });
  });
  push(<View kind={kind} state={run.final} />, { part: "Recap", size: size(run.final) }, {
    label: "Recap",
    tag: "recap",
    title: `Rep complete: ${S.name}`,
    body:
      kind === "bst"
        ? "Insert sorted values (1, 2, 3, 4…) and the tree becomes a linked list of height n. Balanced trees (AVL, red-black) rotate to keep height O(log n)."
        : kind === "hash"
          ? "Good hash functions spread keys evenly. When chains get long, real tables resize (more buckets) and rehash everything."
          : kind === "stack"
            ? "Stacks power undo, the browser back button, function calls (the call stack) and DFS."
            : "Queues power print jobs, task schedulers, message queues and BFS.",
    changes: Object.entries(S.big).map(([op, c]) => `${op}: ${c}`),
  });
  const chips = (i) => {
    const m = meta[i];
    return [
      { Icon: Boxes, label: "Structure", value: m.part, highlight: true },
      { Icon: ListOrdered, label: "Size", value: String(m.size) },
      { Icon: Ruler, label: kind === "bst" ? "Height" : kind === "hash" ? "Buckets" : "Ends used", value: kind === "bst" ? (m.height === undefined ? null : String(m.height)) : kind === "hash" ? String(BUCKETS) : kind === "stack" ? "top" : "front + back" },
      { Icon: Timer, label: "Cost", value: m.op ? S.big[m.op.split(" ")[0].toLowerCase()] ?? null : null },
    ];
  };
  return {
    lesson: {
      crumb: "Form check / Algorithms / Data structures",
      title: `How a ${S.name} Works`,
      subtitle: `Your ${run.steps.length} operations, one at a time.`,
      minutes: 6,
      level: "Beginner",
      legend: [
        { color: "#0b6f9e", label: "result / hot bucket" },
        { color: "#f2c35e", label: "search path" },
        { color: "#cfe9f7", label: "touched" },
      ],
      learn: [
        { text: `The ${S.name.toLowerCase()} rule`, step: 0 },
        { text: "What each operation does", step: 1 },
        { text: "What each operation costs", step: steps.length - 1 },
      ],
      world: (i) => worlds[i],
    },
    steps: steps.map((s, i) => ({ ...s, chips: chips(i) })),
  };
}
function countNodes(n) {
  return n ? 1 + countNodes(n.left) + countNodes(n.right) : 0;
}

/* ---------- lift ---------- */

export default function StructuresLift() {
  const lift = getLift("data-structures");
  const [kind, setKind] = useState("bst");
  const [scripts, setScripts] = useState(PRESETS);
  const text = scripts[kind];
  const run = useMemo(() => runOps(kind, text), [kind, text]);
  const lesson = useMemo(() => (run.ok ? buildLesson(kind, run) : null), [kind, run]);
  const last = run.ok ? run.steps.at(-1) : null;

  return (
    <LiftShell lift={lift} lesson={lesson} formCheckDisabledReason={run.ok ? null : `Fix the operations first: ${run.error}`} resetKey={`${kind}|${text}`}>
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)]">
        <div className="brut space-y-3 p-4">
          <div className="grid grid-cols-2 gap-2">
            {Object.entries(STRUCTURES).map(([k, s]) => (
              <button key={k} onClick={() => setKind(k)} aria-pressed={kind === k} className={`brut-sm brut-press px-2 py-1.5 text-sm font-bold ${kind === k ? "bg-ink text-white" : "bg-white text-ink"}`}>
                {s.name}
              </button>
            ))}
          </div>
          <label className="block text-sm font-semibold text-ink">
            Operations, one per line ({STRUCTURES[kind].ops.join(", ")})
            <textarea
              value={text}
              onChange={(e) => setScripts((s) => ({ ...s, [kind]: e.target.value }))}
              rows={10}
              spellCheck={false}
              className="mt-1 w-full rounded-md border-2 border-ink bg-[#102a3a] p-3 font-mono text-sm text-[#cfe9f7] outline-none focus:ring-4 focus:ring-accent-bright/30"
            />
          </label>
          <button onClick={() => setScripts((s) => ({ ...s, [kind]: PRESETS[kind] }))} className="text-xs font-semibold text-muted hover:text-ink">
            reset example
          </button>
          {!run.ok && (
            <p role="alert" className="brut-sm bg-[#f4a3a3] px-3 py-2 text-sm font-semibold text-ink">
              {run.error}
            </p>
          )}
        </div>
        <div className="brut p-4">
          {run.ok ? (
            <>
              <View kind={kind} state={run.final} step={last} />
              <p className="mt-3 text-sm text-body">
                <span className="font-bold text-ink">Last: {last.line}.</span> {last.text}
              </p>
            </>
          ) : (
            <p className="text-sm text-muted">Fix the operations to see the structure.</p>
          )}
        </div>
      </div>
    </LiftShell>
  );
}
