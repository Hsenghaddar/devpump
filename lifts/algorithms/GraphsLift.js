"use client";

import { useMemo, useState } from "react";
import { Footprints, Layers, Route, Waypoints } from "lucide-react";
import LiftShell from "@/components/LiftShell";
import { getLift } from "@/lib/lifts";
import { parseGraph, pathTo, traverse } from "./graphs";

const PRESETS = {
  "Weighted map": "A-B 4\nA-C 1\nC-B 2\nB-D 5\nC-D 8\nD-E 3",
  "Tree-ish": "A-B\nA-C\nB-D\nB-E\nC-F\nC-G",
  "Directed": "A->B 2\nA->C 5\nB->C 1\nC->D 2\nB->D 6\nD->A 1",
  "Grid": "A-B\nB-C\nA-D\nB-E\nC-F\nD-E\nE-F",
};
const ALGOS = { bfs: "BFS", dfs: "DFS", dijkstra: "Dijkstra" };
const INK = "#102a3a";

/* ---------- visuals ---------- */

function GraphView({ g, step, path, start }) {
  const R = 130;
  const pos = Object.fromEntries(g.nodes.map((n, i) => [n, [180 + R * Math.cos((2 * Math.PI * i) / g.nodes.length - Math.PI / 2), 160 + R * Math.sin((2 * Math.PI * i) / g.nodes.length - Math.PI / 2)].map((v) => Math.round(v * 100) / 100)]));
  const visited = new Set(step?.visited ?? []);
  const frontier = new Set(step?.frontier ?? []);
  const treeEdge = (u, v) => step && (step.prev?.[v] === u || step.prev?.[u] === v) && visited.has(u) && visited.has(v);
  const onPath = (u, v) => {
    if (!path) return false;
    for (let k = 0; k + 1 < path.length; k++) if ((path[k] === u && path[k + 1] === v) || (path[k] === v && path[k + 1] === u)) return true;
    return false;
  };
  return (
    <svg viewBox="0 0 360 320" className="mx-auto block h-auto w-full max-w-[460px]" role="img" aria-label={`Graph with ${g.nodes.length} nodes`}>
      <defs>
        <marker id="g-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
          <path d="M0,0 L10,5 L0,10 z" fill={INK} />
        </marker>
      </defs>
      {g.edges.map((e, k) => {
        const [x1, y1] = pos[e.u];
        const [x2, y2] = pos[e.v];
        const len = Math.hypot(x2 - x1, y2 - y1);
        const ux = (x2 - x1) / len;
        const uy = (y2 - y1) / len;
        const hot = onPath(e.u, e.v);
        const tree = treeEdge(e.u, e.v);
        return (
          <g key={k}>
            <line
              x1={x1 + ux * 20}
              y1={y1 + uy * 20}
              x2={x2 - ux * 22}
              y2={y2 - uy * 22}
              stroke={hot ? "#198754" : tree ? "#0b6f9e" : INK}
              strokeWidth={hot ? 5 : tree ? 4 : 2}
              strokeOpacity={hot || tree ? 1 : 0.45}
              markerEnd={e.dir ? "url(#g-arrow)" : undefined}
            />
            {g.edges.some((x) => x.w !== 1) && (
              <g>
                <rect x={(x1 + x2) / 2 - 10} y={(y1 + y2) / 2 - 9} width={20} height={17} rx={3} fill="#fff" stroke={INK} strokeWidth={1.3} />
                <text x={(x1 + x2) / 2} y={(y1 + y2) / 2 + 4} textAnchor="middle" fontSize="11" fontWeight="800" fill={INK} className="iso-text">
                  {e.w}
                </text>
              </g>
            )}
          </g>
        );
      })}
      {g.nodes.map((n) => {
        const [x, y] = pos[n];
        const cur = step?.visit === n;
        const fill = cur ? "#0b6f9e" : visited.has(n) ? "#7fd3a4" : frontier.has(n) ? "#f2c35e" : "#fff";
        const d = step?.dist?.[n];
        return (
          <g key={n}>
            <circle cx={x} cy={y} r={19} fill={fill} stroke={INK} strokeWidth={n === start ? 4 : 2.5} />
            <text x={x} y={y + 5} textAnchor="middle" fontSize="14" fontWeight="800" fill={cur ? "#fff" : INK} className="iso-text">
              {n}
            </text>
            {d !== undefined && (
              <text x={x} y={y - 25} textAnchor="middle" fontSize="11" fontWeight="800" fill="#0b6f9e" className="iso-text">
                {d === Infinity ? "∞" : d}
              </text>
            )}
          </g>
        );
      })}
    </svg>
  );
}

/* ---------- lesson ---------- */

function buildLesson({ g, algo, start, end, run, path }) {
  const steps = [];
  const worlds = [];
  const meta = [];
  const push = (world, chip, step) => {
    steps.push(step);
    worlds.push(world);
    meta.push(chip);
  };
  const ds = algo === "bfs" ? "queue" : algo === "dfs" ? "stack" : "priority by distance";
  const initDist = algo === "dijkstra" ? Object.fromEntries(g.nodes.map((n) => [n, n === start ? 0 : Infinity])) : undefined;

  push(<GraphView g={g} start={start} />, { part: "Graph" }, {
    label: "Graph",
    tag: "concept",
    title: `${g.nodes.length} nodes, ${g.edges.length} edges${g.directed ? " (directed)" : ""}`,
    body: "A graph is things (nodes) and connections (edges). Maps, social networks, dependencies and the web are all graphs. We store it as an adjacency list: each node's list of neighbours.",
    changes: g.nodes.map((n) => `${n}: ${g.adj[n].map((x) => x.to + (x.w !== 1 ? `(${x.w})` : "")).join(", ") || "—"}`).slice(0, 6),
  });
  push(<GraphView g={g} start={start} step={{ visited: [], frontier: [start], dist: initDist }} />, { part: ALGOS[algo], frontier: start }, {
    label: ALGOS[algo],
    tag: "concept",
    title: { bfs: "BFS: explore in rings using a queue", dfs: "DFS: go deep first using a stack", dijkstra: "Dijkstra: always settle the closest node next" }[algo],
    body: {
      bfs: "Breadth-first search visits all neighbours before their neighbours. On unweighted graphs that finds the path with the fewest edges.",
      dfs: "Depth-first search follows one branch as far as it goes, then backtracks. Good for exploring, cycle detection and topological order.",
      dijkstra: "Keep a tentative distance for every node (∞ at first). Repeatedly take the unsettled node with the smallest distance and relax its edges: if going through it is shorter, update the neighbour.",
    }[algo],
    keyIdea: algo === "dijkstra" ? "Dijkstra needs non-negative weights." : "The only difference between BFS and DFS is queue vs stack.",
    changes: [`Start at ${start}`, `Frontier is a ${ds}`],
  });
  run.steps.forEach((s, k) => {
    push(<GraphView g={g} start={start} step={s} />, { part: ALGOS[algo], visited: s.visited.length, frontier: s.frontier.join(" ") || "empty", order: k + 1 }, {
      label: `Visit ${s.visit}`,
      tag: "try it",
      title: `Visit ${s.visit}${algo === "dijkstra" ? ` (distance ${s.dist[s.visit]})` : ""}`,
      body: `${s.note}.`,
      changes: [`Visited: ${s.visited.join(" → ")}`, `Frontier: ${s.frontier.join(", ") || "empty"}`],
    });
  });
  const unreached = g.nodes.filter((n) => !run.order.includes(n));
  push(<GraphView g={g} start={start} step={run.steps.at(-1)} path={path} />, { part: "Path", visited: run.order.length }, {
    label: "Path",
    tag: path ? "recap" : "watch out",
    title: path ? `Path ${start} → ${end}: ${path.join(" → ")}` : `No path from ${start} to ${end}`,
    body: path
      ? algo === "dijkstra"
        ? `Total weight ${run.dist[end]}. Follow the “previous” pointers back from ${end}.`
        : algo === "bfs"
          ? `${path.length - 1} edges: the fewest possible (BFS ignores weights).`
          : "DFS finds a path, but not necessarily the shortest one."
      : `${unreached.length ? `${unreached.join(", ")} can't be reached from ${start}.` : ""}`,
    changes: [`Visit order: ${run.order.join(", ")}`],
  });
  const others = Object.keys(ALGOS).map((a) => [a, traverse(g, a, start).order.join(" ")]);
  push(<GraphView g={g} start={start} path={path} />, { part: "Recap" }, {
    label: "Recap",
    tag: "recap",
    title: "Rep complete: graph search",
    body: (
      <ol className="list-decimal space-y-1 pl-5">
        <li>BFS = queue, fewest edges. DFS = stack, goes deep. Dijkstra = smallest distance first.</li>
        <li>Each visits every reachable node once: O(V + E) for BFS/DFS, O((V + E) log V) for Dijkstra with a heap.</li>
        <li>Paths come from following “previous” pointers backwards.</li>
      </ol>
    ),
    changes: others.map(([a, o]) => `${ALGOS[a]} order: ${o}`),
  });
  const chips = (i) => {
    const m = meta[i];
    return [
      { Icon: Waypoints, label: "Part", value: m.part, highlight: true },
      { Icon: Footprints, label: "Visited", value: m.visited === undefined ? null : String(m.visited) },
      { Icon: Layers, label: algo === "dijkstra" ? "Unsettled" : algo === "bfs" ? "Queue" : "Stack", value: m.frontier ?? null },
      { Icon: Route, label: "Path", value: i === steps.length - 2 || i === steps.length - 1 ? (path ? path.join("→") : "none") : null },
    ];
  };
  return {
    lesson: {
      crumb: "Form check / Algorithms / Graphs",
      title: "How Graph Search Finds Its Way",
      subtitle: `${ALGOS[algo]} from ${start}${end ? ` to ${end}` : ""}.`,
      minutes: 7,
      level: "Intermediate",
      legend: [
        { color: "#0b6f9e", label: "current / tree edge" },
        { color: "#f2c35e", label: "in frontier" },
        { color: "#7fd3a4", label: "visited / path" },
      ],
      learn: [
        { text: "Graphs as adjacency lists", step: 0 },
        { text: `How ${ALGOS[algo]} chooses the next node`, step: 1 },
        { text: "Trace a search step by step", step: 2 },
        { text: "Rebuild a path from parents", step: steps.length - 2 },
      ],
      world: (i) => worlds[i],
    },
    steps: steps.map((s, i) => ({ ...s, chips: chips(i) })),
  };
}

/* ---------- lift ---------- */

export default function GraphsLift() {
  const lift = getLift("graphs");
  const [text, setText] = useState(PRESETS["Weighted map"]);
  const [algo, setAlgo] = useState("dijkstra");
  const [start, setStart] = useState("A");
  const [end, setEnd] = useState("E");
  const g = useMemo(() => parseGraph(text), [text]);
  const s = g.ok && g.nodes.includes(start) ? start : g.ok ? g.nodes[0] : null;
  const e = g.ok && g.nodes.includes(end) ? end : g.ok ? g.nodes.at(-1) : null;
  const run = useMemo(() => (g.ok ? traverse(g, algo, s) : null), [g, algo, s]);
  const path = run ? pathTo(run.prev, s, e) : null;
  const lesson = useMemo(() => (run ? buildLesson({ g, algo, start: s, end: e, run, path }) : null), [g, algo, s, e, run, path]);

  return (
    <LiftShell lift={lift} lesson={lesson} formCheckDisabledReason={g.ok ? null : `Fix the graph first: ${g.error}`} resetKey={`${text}|${algo}|${s}|${e}`}>
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)]">
        <div className="brut space-y-3 p-4">
          <label className="block text-sm font-semibold text-ink">
            Edges, one per line: A-B 4 (undirected) or A-&gt;B 2 (directed)
            <textarea value={text} onChange={(ev) => setText(ev.target.value)} rows={7} spellCheck={false} className="mt-1 w-full rounded-md border-2 border-ink bg-white p-3 font-mono text-sm outline-none focus:ring-4 focus:ring-accent-bright/30" />
          </label>
          <div className="flex flex-wrap gap-1.5">
            {Object.entries(PRESETS).map(([name, p]) => (
              <button key={name} onClick={() => setText(p)} className={`brut-sm brut-press px-2 py-0.5 text-xs font-bold ${p === text ? "bg-ink text-white" : "bg-white text-ink"}`}>
                {name}
              </button>
            ))}
          </div>
          <div className="grid grid-cols-3 gap-2">
            {Object.entries(ALGOS).map(([k, name]) => (
              <button key={k} onClick={() => setAlgo(k)} aria-pressed={algo === k} className={`brut-sm brut-press px-2 py-1.5 text-sm font-bold ${algo === k ? "bg-ink text-white" : "bg-white text-ink"}`}>
                {name}
              </button>
            ))}
          </div>
          {g.ok && (
            <div className="grid grid-cols-2 gap-3">
              {[
                ["Start", s, setStart],
                ["Goal", e, setEnd],
              ].map(([label, v, set]) => (
                <label key={label} className="text-sm font-semibold text-ink">
                  {label}
                  <select value={v} onChange={(ev) => set(ev.target.value)} className="mt-1 w-full rounded-md border-2 border-ink bg-white px-2 py-1.5 font-mono">
                    {g.nodes.map((n) => (
                      <option key={n}>{n}</option>
                    ))}
                  </select>
                </label>
              ))}
            </div>
          )}
          {!g.ok && (
            <p role="alert" className="brut-sm bg-[#f4a3a3] px-3 py-2 text-sm font-semibold text-ink">
              {g.error}
            </p>
          )}
        </div>
        <div className="brut p-4">
          {g.ok && run ? (
            <>
              <GraphView g={g} start={s} step={run.steps.at(-1)} path={path} />
              <div className="mt-3 flex flex-wrap gap-2 text-sm font-bold">
                <span className="brut-sm bg-white px-2 py-1">Order: {run.order.join(" → ")}</span>
                <span className={`brut-sm px-2 py-1 ${path ? "bg-[#7fd3a4]" : "bg-[#f4a3a3]"}`}>
                  {path ? `${s} → ${e}: ${path.join(" → ")}${algo === "dijkstra" ? ` (cost ${run.dist[e]})` : ""}` : `No path ${s} → ${e}`}
                </span>
              </div>
            </>
          ) : (
            <p className="text-sm text-muted">Enter a graph.</p>
          )}
        </div>
      </div>
    </LiftShell>
  );
}
