"use client";

import { useMemo, useState } from "react";
import { CircleCheck, CircleX, Database, Gauge, Percent, User, Zap } from "lucide-react";
import SystemShell, { NumberField, Panel, inputCls } from "@/components/labs/SystemShell";
import { World, iso } from "@/components/iso";
import { parseList, simulateCache } from "./sims";

const MAX_TRACE = 14;

function CacheSlots({ items, capacity, hot, evicted }) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      {Array.from({ length: capacity }, (_, i) => items[i] ?? null).map((k, i) => (
        <span key={i} className={`brut-sm min-w-16 px-2 py-1 text-center font-mono text-sm font-bold ${k === hot ? "bg-[var(--cat-text)]" : k ? "bg-white" : "bg-panel-2 text-muted"} text-ink`}>
          {k ?? "empty"}
        </span>
      ))}
      {evicted && <span className="text-sm font-bold text-bad">evicted {evicted}</span>}
      <span className="label-mono ml-auto text-[10px] text-muted">least recent ← → most recent</span>
    </div>
  );
}

function buildLesson({ requests, capacity, cacheMs, dbMs, sim }) {
  const steps = [];
  const metas = [];
  const flowsAt = [];
  const LAP = iso(40, 190, 70);
  const CACHE = iso(200, 40, 45);
  const DB = iso(360, 120, 55);
  const add = (step, meta, flows = []) => {
    steps.push(step);
    metas.push(meta);
    flowsAt.push(flows);
  };
  add(
    {
      label: "Slow DB",
      tag: "problem",
      title: `Every read takes ${dbMs} ms from the database`,
      body: "Databases are durable and correct, but every query costs disk and network time, and they're the hardest part to scale. Most apps read the same popular data over and over.",
      keyIdea: "Cache what's read often and changes rarely.",
      changes: [`Database read: ${dbMs} ms`, `Cache read: ${cacheMs} ms`],
    },
    { seen: 0 },
    [{ id: "db", props: { from: LAP, to: DB, kind: "request", bend: 30, label: `query · ${dbMs} ms` } }]
  );
  add(
    {
      label: "Cache-aside",
      tag: "concept",
      title: "Cache-aside: check the cache first",
      body: "On a read, ask the cache. Hit: return it immediately. Miss: read the database, store the answer in the cache, then return it. The cache is small, so when it's full something has to go.",
      changes: [`Cache holds ${capacity} items`, "Policy: evict the least recently used (LRU)"],
    },
    { seen: 0 },
    [{ id: "ask", props: { from: LAP, to: CACHE, kind: "info", bend: 25, label: "get(key)" } }]
  );
  const shown = sim.steps.slice(0, MAX_TRACE);
  shown.forEach((s, k) => {
    const done = sim.steps.slice(0, k + 1);
    const hits = done.filter((x) => x.hit).length;
    add(
      {
        label: s.hit ? s.key : `${s.key} miss`,
        tag: s.hit ? "try it" : "watch out",
        title: `get(${s.key}): ${s.hit ? "hit" : "miss"} · ${s.latency} ms`,
        body: s.hit
          ? `${s.key} is in the cache, so it's served in ${cacheMs} ms and marked as most recently used.`
          : `${s.key} isn't cached: go to the database (${dbMs} ms), then store it.${s.evicted ? ` The cache is full, so ${s.evicted}, the least recently used key, is evicted.` : ""}`,
        changes: [`Cache: ${s.after.join(", ")}`, ...(s.evicted ? [`Evicted ${s.evicted}`] : [])],
        stage: <CacheSlots items={s.after} capacity={capacity} hot={s.key} evicted={s.evicted} />,
      },
      { seen: k + 1, hits, lat: done.reduce((a, x) => a + x.latency, 0) / (k + 1), hit: s.hit },
      s.hit
        ? [{ id: "hit", props: { from: CACHE, to: iso(100, 230, 14), kind: "response", bend: -25, label: `${s.key} · ${cacheMs} ms` } }]
        : [
            { id: "miss", props: { from: LAP, to: CACHE, kind: "danger", bend: 25, label: `${s.key}? miss` } },
            { id: "load", props: { from: iso(230, 60, 20), to: DB, kind: "request", bend: 20, label: "load", delay: 0.5 } },
          ]
    );
  });
  if (sim.steps.length > MAX_TRACE)
    add(
      { label: "…rest", tag: "concept", title: `${sim.steps.length - MAX_TRACE} more requests`, body: "Same rules for the rest of your traffic.", changes: [`${sim.steps.length} requests in total`] },
      { seen: sim.steps.length, hits: sim.hits, lat: sim.avg }
    );
  add(
    {
      label: "Hit ratio",
      tag: "recap",
      title: `Hit ratio ${Math.round(sim.ratio * 100)}%: average ${sim.avg.toFixed(1)} ms instead of ${dbMs} ms`,
      body: `Average latency = hit ratio × cache time + miss ratio × (cache + database). Even a modest hit ratio takes most of the load off the database: it served ${sim.misses} of ${requests.length} reads instead of all of them.`,
      changes: [`Hits ${sim.hits}`, `Misses ${sim.misses}`, `Database load −${Math.round(sim.ratio * 100)}%`],
    },
    { seen: sim.steps.length, hits: sim.hits, lat: sim.avg }
  );
  add(
    {
      label: "Stale data",
      tag: "watch out",
      title: "The hard part: keeping the cache honest",
      body: "When data changes, the cached copy is stale. Common fixes: delete the key on every write (invalidate), give entries a time-to-live (TTL) so they expire, or write through the cache. “There are only two hard things in computer science: cache invalidation and naming things.”",
      changes: ["Invalidate on write", "TTL for eventual freshness", "Never cache per-user secrets in a shared cache"],
    },
    { seen: sim.steps.length, hits: sim.hits, lat: sim.avg }
  );
  const nodes = [
    { id: "you", from: 0, kind: "laptop", props: { x: 0, y: 160 } },
    { id: "app", from: 0, kind: "pill", props: { x: -104, y: 225, text: "app server", Icon: User } },
    { id: "cache", from: 1, props: (s) => ({ x: 170, y: 10, w: 60, d: 60, h: 45, color: "#54217b", Icon: Zap, label: "cache", sub: `${capacity} slots`, glow: metas[s]?.hit === true || s === 1 }) },
    { id: "db", from: 0, props: (s) => ({ x: 330, y: 90, w: 70, d: 70, h: 55, color: "#1595d1", Icon: Database, label: "database", sub: `${dbMs} ms`, glow: metas[s]?.hit === false || s === 0 }) },
  ];
  const flows = flowsAt.flatMap((fs, i) => fs.map((f) => ({ ...f, id: `${f.id}-${i}`, at: [i] })));
  return {
    lesson: {
      crumb: "Gym floor / Caching",
      title: "How a Cache Takes Load Off the Database",
      subtitle: `${requests.length} reads, a ${capacity}-slot LRU cache.`,
      minutes: 8,
      level: "Intermediate",
      legend: [
        { color: "#198754", label: "hit" },
        { color: "#dc3545", label: "miss" },
        { color: "#1595d1", label: "database query" },
      ],
      learn: [
        { text: "Why databases get overloaded", step: 0 },
        { text: "How cache-aside reads work", step: 1 },
        { text: "What LRU evicts and why", step: 2 },
        { text: "Hit ratio and average latency", step: steps.length - 2 },
        { text: "How to avoid stale data", step: steps.length - 1 },
      ],
      world: (i) => <World step={i} nodes={nodes} flows={flows} viewBox="-280 -80 760 380" />,
    },
    steps: steps.map((s, i) => {
      const m = metas[i];
      return {
        ...s,
        chips: [
          { Icon: CircleCheck, label: "Hits", value: m.seen ? String(m.hits) : null, tone: "good" },
          { Icon: CircleX, label: "Misses", value: m.seen ? String(m.seen - m.hits) : null, tone: m.seen && m.seen - m.hits ? "bad" : undefined },
          { Icon: Percent, label: "Hit ratio", value: m.seen ? `${Math.round((m.hits / m.seen) * 100)}%` : null },
          { Icon: Gauge, label: "Avg latency", value: m.seen ? `${m.lat.toFixed(1)} ms` : null, highlight: true },
        ],
      };
    }),
  };
}

export default function CachingLesson({ lesson }) {
  const [text, setText] = useState("home, product-1, home, cart, product-2, home, product-1, home, product-3, cart, home");
  const [capacity, setCapacity] = useState(3);
  const [cacheMs, setCacheMs] = useState(2);
  const [dbMs, setDbMs] = useState(50);
  const parsed = useMemo(() => parseList(text), [text]);
  const sim = useMemo(() => (parsed.ok ? simulateCache(parsed.items, capacity, cacheMs, dbMs) : null), [parsed, capacity, cacheMs, dbMs]);
  const built = useMemo(() => (sim ? buildLesson({ requests: parsed.items, capacity, cacheMs, dbMs, sim }) : null), [sim, parsed, capacity, cacheMs, dbMs]);

  return (
    <SystemShell lesson={lesson} built={built} disabledReason={parsed.ok ? null : parsed.error} resetKey={`${text}|${capacity}|${cacheMs}|${dbMs}`}>
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)]">
        <Panel title="Your traffic and cache">
          <label className="block text-sm font-semibold text-ink">
            Keys read, in order
            <textarea value={text} onChange={(e) => setText(e.target.value)} rows={3} spellCheck={false} className={`mt-1 ${inputCls}`} />
          </label>
          <div className="mt-3 grid grid-cols-3 gap-3">
            <NumberField label="Cache slots" value={capacity} onChange={setCapacity} min={1} max={8} />
            <NumberField label="Cache ms" value={cacheMs} onChange={setCacheMs} min={0} max={50} />
            <NumberField label="Database ms" value={dbMs} onChange={setDbMs} min={1} max={2000} />
          </div>
          {!parsed.ok && (
            <p role="alert" className="brut-sm mt-3 bg-[#f4a3a3] px-3 py-2 text-sm font-semibold text-ink">
              {parsed.error}
            </p>
          )}
        </Panel>
        <Panel title={sim ? `${sim.hits} hits · ${sim.misses} misses · ${Math.round(sim.ratio * 100)}% hit ratio` : "Result"}>
          {sim && (
            <div className="space-y-3">
              <div className="flex flex-wrap gap-1">
                {sim.steps.map((s, i) => (
                  <span key={i} title={s.hit ? "hit" : `miss${s.evicted ? `, evicted ${s.evicted}` : ""}`} className={`brut-sm px-1.5 py-0.5 font-mono text-xs font-bold text-ink ${s.hit ? "bg-[#7fd3a4]" : "bg-[#f4a3a3]"}`}>
                    {s.key}
                  </span>
                ))}
              </div>
              <CacheSlots items={sim.steps.at(-1).after} capacity={capacity} />
              <div className="grid grid-cols-2 gap-2 text-sm font-bold">
                <span className="brut-sm bg-white px-2 py-1">With cache: {sim.avg.toFixed(1)} ms avg</span>
                <span className="brut-sm bg-white px-2 py-1">Without: {dbMs} ms avg</span>
              </div>
            </div>
          )}
        </Panel>
      </div>
    </SystemShell>
  );
}
