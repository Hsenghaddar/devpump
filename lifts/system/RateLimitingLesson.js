"use client";

import { useMemo, useState } from "react";
import { Ban, CircleCheck, Coins, Timer } from "lucide-react";
import SystemShell, { NumberField, Panel, inputCls } from "@/components/labs/SystemShell";
import { fixedWindow, parseNums, tokenBucket } from "./sims";

const MAX_TRACE = 16;

/** Timeline: each request as a dot (green allowed, red 429), with token level as a step line. */
function Timeline({ steps, capacity, upto = steps.length - 1 }) {
  const end = Math.max(1000, steps.at(-1)?.t ?? 0);
  const W = 640;
  const H = 150;
  const X = (t) => 20 + (t / end) * (W - 40);
  const Y = (tok) => 20 + (1 - tok / capacity) * (H - 60);
  const pts = steps.slice(0, upto + 1).flatMap((s) => [`${X(s.t)},${Y(s.before)}`, `${X(s.t)},${Y(s.after)}`]);
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="block h-auto w-full" role="img" aria-label="Requests over time with token level">
      <line x1={20} y1={H - 40} x2={W - 20} y2={H - 40} stroke="#102a3a" strokeWidth={2} />
      {[0, capacity].map((v) => (
        <text key={v} x={4} y={Y(v) + 4} fontSize="10" fill="#4d6170">
          {v}
        </text>
      ))}
      {pts.length > 1 && <polyline points={pts.join(" ")} fill="none" stroke="#54217b" strokeWidth={2.5} />}
      {steps.map((s, i) => (
        <g key={i} opacity={i <= upto ? 1 : 0.2}>
          <circle cx={X(s.t)} cy={H - 40} r={7} fill={s.ok ? "#7fd3a4" : "#f4a3a3"} stroke="#102a3a" strokeWidth={2} />
          {i === upto && <circle cx={X(s.t)} cy={H - 40} r={11} fill="none" stroke="#0b6f9e" strokeWidth={2.5} />}
        </g>
      ))}
      <text x={W - 20} y={H - 14} textAnchor="end" fontSize="10" fill="#4d6170">
        time → {end} ms
      </text>
      <text x={24} y={14} fontSize="10" fontWeight="700" fill="#54217b">
        tokens in the bucket
      </text>
    </svg>
  );
}

function buildLesson({ times, capacity, rate, tb, fw, limit, windowMs }) {
  const steps = [];
  const metas = [];
  const add = (world, meta, step) => {
    steps.push({ ...step, world });
    metas.push(meta);
  };
  add(<Timeline steps={tb.steps} capacity={capacity} upto={-1} />, {}, {
    label: "Why",
    tag: "problem",
    title: "One client can drown your API",
    body: "A buggy script, a scraper or an attacker can send thousands of requests a second. Rate limiting caps how fast each client may go, so everyone else still gets served.",
    keyIdea: "Over the limit = HTTP 429 Too Many Requests, usually with a Retry-After header.",
    changes: [`${times.length} requests from one client`],
  });
  add(<Timeline steps={tb.steps} capacity={capacity} upto={-1} />, { tokens: capacity }, {
    label: "Bucket",
    tag: "concept",
    title: `Token bucket: ${capacity} tokens, refills ${rate}/s`,
    body: "The bucket starts full. Every request spends one token; no token means 429. Tokens drip back in at a steady rate up to the capacity, so short bursts are fine but the long-run average is capped.",
    changes: [`Burst up to ${capacity}`, `Sustained ${rate} requests/second`],
  });
  tb.steps.slice(0, MAX_TRACE).forEach((s, k) => {
    const done = tb.steps.slice(0, k + 1);
    add(<Timeline steps={tb.steps} capacity={capacity} upto={k} />, { tokens: s.after, allowed: done.filter((x) => x.ok).length, blocked: done.filter((x) => !x.ok).length, t: s.t }, {
      label: `${s.t}ms`,
      tag: s.ok ? "try it" : "watch out",
      title: `t = ${s.t} ms: ${s.ok ? "allowed" : "429 Too Many Requests"}`,
      body: `Refill since the last request brings the bucket to ${s.before.toFixed(2)} token${s.before === 1 ? "" : "s"}. ${s.ok ? `Spend one: ${s.after.toFixed(2)} left.` : "Less than one whole token, so the request is rejected and nothing is spent."}`,
      changes: [`Tokens: ${s.before.toFixed(2)} → ${s.after.toFixed(2)}`],
    });
  });
  if (tb.steps.length > MAX_TRACE)
    add(<Timeline steps={tb.steps} capacity={capacity} />, { allowed: tb.allowed, blocked: tb.steps.length - tb.allowed }, { label: "…rest", tag: "concept", title: `${tb.steps.length - MAX_TRACE} more requests`, body: "Same rule for the rest.", changes: [`${tb.allowed} allowed in total`] });
  const fwAllowed = fw.filter((x) => x.ok).length;
  add(<Timeline steps={tb.steps} capacity={capacity} />, { allowed: tb.allowed, blocked: tb.steps.length - tb.allowed }, {
    label: "Fixed window",
    tag: "watch out",
    title: `Fixed window (${limit} per ${windowMs} ms) would allow ${fwAllowed}`,
    body: `A simpler limiter counts requests per window (e.g. per second) and resets at each boundary. The catch: a client can send ${limit} at the end of one window and ${limit} more at the start of the next, so double the limit gets through in a moment. The token bucket smooths that out.`,
    stage: (
      <div className="flex flex-wrap gap-1">
        {fw.map((x, i) => (
          <span key={i} className={`brut-sm px-1.5 py-0.5 font-mono text-xs font-bold text-ink ${x.ok ? "bg-[#7fd3a4]" : "bg-[#f4a3a3]"}`}>
            {x.t}ms·w{x.window}
          </span>
        ))}
      </div>
    ),
    changes: [`Token bucket allowed ${tb.allowed}`, `Fixed window allowed ${fwAllowed}`],
  });
  add(<Timeline steps={tb.steps} capacity={capacity} />, { allowed: tb.allowed, blocked: tb.steps.length - tb.allowed }, {
    label: "Recap",
    tag: "recap",
    title: "Where limits live",
    body: "Limits usually sit in an API gateway or load balancer, keyed by API key, user id or IP, and stored in something shared like Redis so every server sees the same counts. Clients should back off and retry after the time in Retry-After.",
    changes: ["Token bucket: bursty but capped", "Fixed window: simple, leaks at edges", "Sliding window: the in-between"],
  });
  return {
    lesson: {
      crumb: "Gym floor / Rate limiting",
      title: "How a Token Bucket Says No",
      subtitle: `${times.length} requests, ${capacity}-token bucket refilling ${rate}/s.`,
      minutes: 7,
      level: "Intermediate",
      legend: [
        { color: "#7fd3a4", label: "allowed" },
        { color: "#f4a3a3", label: "429" },
        { color: "#54217b", label: "tokens" },
      ],
      learn: [
        { text: "Why APIs rate limit", step: 0 },
        { text: "How a token bucket works", step: 1 },
        { text: "Trace each request's tokens", step: 2 },
        { text: "The fixed-window boundary problem", step: steps.length - 2 },
      ],
      world: (i) => steps[i].world,
    },
    steps: steps.map(({ world, ...s }, i) => {
      const m = metas[i];
      return {
        ...s,
        chips: [
          { Icon: Coins, label: "Tokens", value: m.tokens === undefined ? null : m.tokens.toFixed(2), highlight: true },
          { Icon: CircleCheck, label: "Allowed", value: m.allowed === undefined ? null : String(m.allowed), tone: "good" },
          { Icon: Ban, label: "429s", value: m.blocked === undefined ? null : String(m.blocked), tone: m.blocked ? "bad" : undefined },
          { Icon: Timer, label: "Time", value: m.t === undefined ? null : `${m.t} ms` },
        ],
      };
    }),
  };
}

export default function RateLimitingLesson({ lesson }) {
  const [timesText, setTimesText] = useState("0, 50, 100, 150, 200, 250, 900, 950, 1000, 1050, 1100, 1700");
  const [capacity, setCapacity] = useState(3);
  const [rate, setRate] = useState(2);
  const [limit, setLimit] = useState(3);
  const [windowMs, setWindowMs] = useState(1000);
  const parsed = useMemo(() => parseNums(timesText, 40), [timesText]);
  const sim = useMemo(() => {
    if (!parsed.ok) return null;
    const sorted = [...parsed.items].sort((a, b) => a - b);
    return { sorted, tb: tokenBucket(sorted, capacity, rate), fw: fixedWindow(sorted, limit, windowMs) };
  }, [parsed, capacity, rate, limit, windowMs]);
  const tb = sim?.tb;
  const fw = sim?.fw;
  const built = useMemo(() => (sim ? buildLesson({ times: sim.sorted, capacity, rate, tb: sim.tb, fw: sim.fw, limit, windowMs }) : null), [sim, capacity, rate, limit, windowMs]);

  return (
    <SystemShell lesson={lesson} built={built} disabledReason={parsed.ok ? null : parsed.error} resetKey={`${timesText}|${capacity}|${rate}|${limit}|${windowMs}`}>
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)]">
        <Panel title="Requests and limits">
          <label className="block text-sm font-semibold text-ink">
            Request times (ms from start)
            <textarea value={timesText} onChange={(e) => setTimesText(e.target.value)} rows={2} spellCheck={false} className={`mt-1 ${inputCls}`} />
          </label>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {[
              ["Steady", "0, 500, 1000, 1500, 2000, 2500, 3000"],
              ["Burst", "0, 10, 20, 30, 40, 50, 60, 70"],
              ["Window edge", "900, 950, 990, 1000, 1010, 1050"],
            ].map(([n, v]) => (
              <button key={n} onClick={() => setTimesText(v)} className={`brut-sm brut-press px-2 py-0.5 text-xs font-bold ${v === timesText ? "bg-ink text-white" : "bg-white text-ink"}`}>
                {n}
              </button>
            ))}
          </div>
          <div className="mt-3 grid grid-cols-2 gap-3">
            <NumberField label="Bucket capacity" value={capacity} onChange={setCapacity} min={1} max={20} />
            <NumberField label="Refill per second" value={rate} onChange={setRate} min={1} max={50} />
            <NumberField label="Fixed window limit" value={limit} onChange={setLimit} min={1} max={20} />
            <NumberField label="Window (ms)" value={windowMs} onChange={setWindowMs} min={100} max={10000} />
          </div>
          {!parsed.ok && (
            <p role="alert" className="brut-sm mt-3 bg-[#f4a3a3] px-3 py-2 text-sm font-semibold text-ink">
              {parsed.error}
            </p>
          )}
        </Panel>
        <Panel title={tb ? `Token bucket: ${tb.allowed} allowed, ${tb.steps.length - tb.allowed} rejected` : "Result"}>
          {tb && (
            <>
              <Timeline steps={tb.steps} capacity={capacity} />
              <p className="mt-2 text-sm text-body">
                Fixed window ({limit} per {windowMs} ms) would allow <strong className="text-ink">{fw.filter((x) => x.ok).length}</strong>.
              </p>
            </>
          )}
        </Panel>
      </div>
    </SystemShell>
  );
}
