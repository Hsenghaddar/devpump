"use client";

import { useMemo, useState } from "react";
import { Activity, Scale, Server, Shuffle, User } from "lucide-react";
import SystemShell, { NumberField, Panel, inputCls } from "@/components/labs/SystemShell";
import { World, iso } from "@/components/iso";
import { LB_ALGOS, parseList, parseNums, simulateLB } from "./sims";

const COLORS = ["#1595d1", "#bd9fe0", "#f2c35e", "#7fd3c7"];
const MAX_TRACE = 12;

function LoadBars({ load, count, hot }) {
  const max = Math.max(...load, 1);
  return (
    <div className="space-y-1.5">
      {load.map((l, s) => (
        <div key={s} className="flex items-center gap-2 text-sm">
          <span className={`w-20 shrink-0 font-bold ${s === hot ? "text-accent" : "text-ink"}`}>server {s + 1}</span>
          <div className="h-6 flex-1 rounded border-2 border-ink bg-white">
            <div className="h-full" style={{ width: `${(l / max) * 100}%`, background: COLORS[s % COLORS.length] }} />
          </div>
          <span className="w-28 shrink-0 font-mono text-xs text-ink">
            {count[s]} req · {l} ms
          </span>
        </div>
      ))}
    </div>
  );
}

const serverPos = (s, n) => ({ x: 300, y: -60 + s * (300 / Math.max(n - 1, 1)) - (n === 1 ? -90 : 0) });

function buildLesson({ algo, servers, sim, durations }) {
  const steps = [];
  const metas = [];
  const flowsAt = [];
  const LB = iso(165, 85, 40);
  const add = (step, meta, flows = []) => {
    steps.push(step);
    metas.push(meta);
    flowsAt.push(flows);
  };
  add(
    {
      label: "One server",
      tag: "problem",
      title: "One server can only do so much",
      body: "When traffic grows, the fix is more servers (horizontal scaling). But clients need one address to talk to, and someone has to decide which server handles each request.",
      keyIdea: "A load balancer is one front door for many servers.",
      changes: [`${servers} servers behind one address`],
    },
    { seen: 0 }
  );
  add(
    {
      label: LB_ALGOS[algo],
      tag: "concept",
      title: `Strategy: ${LB_ALGOS[algo]}`,
      body: {
        rr: "Hand requests out in turn: 1, 2, 3, 1, 2, 3… Simple and fair when every request costs the same, but blind to slow ones.",
        least: "Send each request to the server with the fewest requests in progress right now. Adapts when some requests are slow.",
        hash: "Hash the client's id (like its IP) to pick a server, so the same client always lands on the same server. Useful for caches and sessions, but uneven if a few clients are busy.",
      }[algo],
      changes: [`${durations.length} requests, every ${sim.steps[1]?.t ?? 0} ms`],
    },
    { seen: 0 },
    []
  );
  sim.steps.slice(0, MAX_TRACE).forEach((s, k) => {
    add(
      {
        label: `#${k + 1} → S${s.server + 1}`,
        tag: "try it",
        title: `Request ${k + 1} (${s.dur} ms) → server ${s.server + 1}`,
        body: `At t = ${s.t} ms the active connections are [${s.active.join(", ")}]. ${LB_ALGOS[algo]} picks server ${s.server + 1}: ${s.why}.`,
        changes: [`Server ${s.server + 1} busy until ${s.t + s.dur} ms`],
      },
      { seen: k + 1, server: s.server, active: s.active },
      [
        { id: "in", props: { from: iso(40, 190, 70), to: LB, kind: "request", bend: 20, label: algo === "hash" ? s.client : `#${k + 1}` } },
        { id: "out", props: { from: iso(190, 100, 20), to: iso(serverPos(s.server, servers).x + 30, serverPos(s.server, servers).y + 30, 45), kind: "response", bend: 10, label: `${s.dur} ms`, delay: 0.4 } },
      ]
    );
  });
  const busiest = sim.load.indexOf(Math.max(...sim.load));
  const spread = Math.max(...sim.load) / Math.max(1, Math.min(...sim.load));
  add(
    {
      label: "Result",
      tag: spread > 2 ? "watch out" : "recap",
      title: spread > 2 ? `Uneven: server ${busiest + 1} did ${spread.toFixed(1)}× the work of the lightest` : "Work is spread fairly evenly",
      body: spread > 2 ? "Counting requests isn't the same as counting work. Try least connections on the same traffic and compare." : "Every server got a similar share of the work.",
      stage: <LoadBars load={sim.load} count={sim.count} hot={busiest} />,
      changes: sim.load.map((l, i) => `Server ${i + 1}: ${sim.count[i]} requests, ${l} ms of work`),
    },
    { seen: sim.steps.length, server: busiest }
  );
  add(
    {
      label: "Health",
      tag: "concept",
      title: "Health checks, failover and sticky sessions",
      body: "The balancer pings each server; a server that fails checks is taken out of rotation, so users don't notice a crash. If servers keep session state in memory, you need sticky sessions (like IP hash), which is why most apps store sessions in a shared store instead.",
      changes: ["Health checks remove dead servers", "Stateless servers scale best"],
    },
    { seen: sim.steps.length }
  );
  const nodes = [
    { id: "you", from: 0, kind: "laptop", props: { x: 0, y: 160 } },
    { id: "clients", from: 0, kind: "pill", props: { x: -104, y: 225, text: "clients", Icon: User } },
    { id: "lb", from: 1, props: { x: 140, y: 60, w: 55, d: 55, h: 40, color: "#54217b", Icon: Shuffle, label: "LB", sub: LB_ALGOS[algo] } },
    ...Array.from({ length: servers }, (_, s) => ({
      id: `s${s}`,
      from: 0,
      props: (st) => ({ ...serverPos(s, servers), w: 60, d: 60, h: 45, color: COLORS[s % COLORS.length], Icon: Server, label: `server ${s + 1}`, glow: metas[st]?.server === s }),
    })),
  ];
  const flows = flowsAt.flatMap((fs, i) => fs.map((f) => ({ ...f, id: `${f.id}-${i}`, at: [i] })));
  return {
    lesson: {
      crumb: "Gym floor / Load balancing",
      title: "How a Load Balancer Spreads Traffic",
      subtitle: `${LB_ALGOS[algo]} across ${servers} servers.`,
      minutes: 8,
      level: "Intermediate",
      legend: [
        { color: "#1595d1", label: "incoming" },
        { color: "#198754", label: "forwarded" },
      ],
      learn: [
        { text: "Why we scale out", step: 0 },
        { text: `How ${LB_ALGOS[algo]} chooses`, step: 1 },
        { text: "Requests vs actual work", step: steps.length - 2 },
        { text: "Health checks and sticky sessions", step: steps.length - 1 },
      ],
      world: (i) => <World step={i} nodes={nodes} flows={flows} viewBox="-280 -120 780 460" />,
    },
    steps: steps.map((s, i) => {
      const m = metas[i];
      return {
        ...s,
        chips: [
          { Icon: Scale, label: "Strategy", value: LB_ALGOS[algo], highlight: true },
          { Icon: Activity, label: "Requests", value: m.seen ? String(m.seen) : null },
          { Icon: Server, label: "Chosen", value: m.server !== undefined ? `server ${m.server + 1}` : null },
          { Icon: Shuffle, label: "Active", value: m.active ? `[${m.active.join(", ")}]` : null },
        ],
      };
    }),
  };
}

export default function LoadBalancingLesson({ lesson }) {
  const [algo, setAlgo] = useState("rr");
  const [servers, setServers] = useState(3);
  const [gap, setGap] = useState(40);
  const [durText, setDurText] = useState("400, 20, 30, 400, 25, 20, 400, 30, 20");
  const [clientText, setClientText] = useState("alice, bob, carol, alice, dave");
  const durs = useMemo(() => parseNums(durText), [durText]);
  const clients = useMemo(() => parseList(clientText), [clientText]);
  const sim = useMemo(() => (durs.ok && clients.ok ? simulateLB(algo, servers, durs.items, gap, clients.items) : null), [algo, servers, gap, durs, clients]);
  const all = useMemo(() => (durs.ok && clients.ok ? Object.keys(LB_ALGOS).map((a) => [a, simulateLB(a, servers, durs.items, gap, clients.items)]) : []), [servers, gap, durs, clients]);
  const built = useMemo(() => (sim ? buildLesson({ algo, servers, sim, durations: durs.items }) : null), [sim, algo, servers, durs]);
  const error = !durs.ok ? durs.error : !clients.ok ? clients.error : null;

  return (
    <SystemShell lesson={lesson} built={built} disabledReason={error} resetKey={`${algo}|${servers}|${gap}|${durText}|${clientText}`}>
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)]">
        <Panel title="Servers and traffic">
          <div className="grid grid-cols-3 gap-2">
            {Object.entries(LB_ALGOS).map(([k, name]) => (
              <button key={k} onClick={() => setAlgo(k)} aria-pressed={algo === k} className={`brut-sm brut-press px-2 py-1.5 text-sm font-bold ${algo === k ? "bg-ink text-white" : "bg-white text-ink"}`}>
                {name}
              </button>
            ))}
          </div>
          <div className="mt-3 grid grid-cols-2 gap-3">
            <NumberField label="Servers" value={servers} onChange={setServers} min={1} max={4} />
            <NumberField label="New request every (ms)" value={gap} onChange={setGap} min={1} max={1000} />
          </div>
          <label className="mt-3 block text-sm font-semibold text-ink">
            How long each request takes (ms)
            <input value={durText} onChange={(e) => setDurText(e.target.value)} spellCheck={false} className={`mt-1 ${inputCls}`} />
          </label>
          <label className="mt-3 block text-sm font-semibold text-ink">
            Client ids (used by IP hash, repeated in order)
            <input value={clientText} onChange={(e) => setClientText(e.target.value)} spellCheck={false} className={`mt-1 ${inputCls}`} />
          </label>
          {error && (
            <p role="alert" className="brut-sm mt-3 bg-[#f4a3a3] px-3 py-2 text-sm font-semibold text-ink">
              {error}
            </p>
          )}
        </Panel>
        <Panel title="Work per server">
          {sim && (
            <div className="space-y-5">
              <LoadBars load={sim.load} count={sim.count} />
              <div>
                <div className="label-mono mb-1 font-bold text-ink">Busiest server's work, by strategy</div>
                <div className="flex flex-wrap gap-2 text-sm font-bold">
                  {all.map(([a, r]) => (
                    <span key={a} className={`brut-sm px-2 py-1 ${a === algo ? "bg-[var(--cat-security)]" : "bg-white"}`}>
                      {LB_ALGOS[a]}: {Math.max(...r.load)} ms
                    </span>
                  ))}
                </div>
              </div>
            </div>
          )}
        </Panel>
      </div>
    </SystemShell>
  );
}
