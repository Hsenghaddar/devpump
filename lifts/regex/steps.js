"use client";

import { motion } from "framer-motion";
import { useEffect, useMemo, useState } from "react";
import { Check, Cog, FileText, Footprints, Pause, Play, Regex, Target, Undo2 } from "lucide-react";
import { World, iso } from "@/components/iso";
import { caption, describeAtom, parse, topTokens, trace } from "./engine";

export const TOKEN_COLORS = ["#0b6f9e", "#54217b", "#c2255c", "#198754", "#b86e00", "#0f8a8a"];

const KIND_STYLE = {
  start: { color: "var(--info)", label: "start" },
  match: { color: "var(--good)", label: "match" },
  fail: { color: "var(--bad)", label: "fail" },
  backtrack: { color: "var(--warn)", label: "backtrack" },
};

const showChar = (c) => (c === " " ? "␣" : c === "\n" ? "↵" : c === "\t" ? "⇥" : c);

/* ---------- Step 1: tokens ---------- */

function TokensVisual({ pattern, ast }) {
  const tokens = topTokens(ast);
  return (
    <div>
      <div className="thin-scroll overflow-x-auto rounded-xl border border-line bg-bg p-4 font-mono text-2xl">
        <span className="text-muted">/</span>
        {tokens.map((t, n) => (
          <motion.span
            key={n}
            initial={{ opacity: 0.2 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.2 + n * 0.25 }}
            style={{ color: TOKEN_COLORS[n % TOKEN_COLORS.length] }}
            className="mx-0.5 rounded px-0.5"
          >
            {pattern.slice(t.start, t.end)}
          </motion.span>
        ))}
        <span className="text-muted">/</span>
      </div>
      <div className="mt-4 space-y-2">
        {tokens.map((t, n) => (
          <motion.div
            key={n}
            initial={{ opacity: 0, x: -8 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: 0.4 + n * 0.25 }}
            className="flex items-center gap-3 rounded-lg border border-line px-3 py-2 text-sm"
          >
            <code
              className="min-w-16 rounded bg-bg px-2 py-0.5 text-center font-mono"
              style={{ color: TOKEN_COLORS[n % TOKEN_COLORS.length] }}
            >
              {pattern.slice(t.start, t.end)}
            </code>
            <span className="text-muted">{describeNode(t)}</span>
          </motion.div>
        ))}
      </div>
    </div>
  );
}

function describeNode(node) {
  if (node.type === "quant") return `${describeAtom(node.body)}, ${describeAtom(node)}`;
  if (node.type === "group") {
    return `${describeAtom(node)}: remembers what it matches`;
  }
  return describeAtom(node);
}

/* ---------- Step 2: sentence tree ---------- */

function children(node) {
  if (node.type === "seq") return node.items;
  if (node.type === "alt") return node.options;
  if (node.type === "group" || node.type === "quant") return [node.body];
  return [];
}

function TreeNode({ node, pattern, parentAlt, optionIndex }) {
  // Flatten trivial sequences so the tree reads naturally.
  if (node.type === "seq" && !parentAlt) {
    return node.items.map((c, n) => <TreeNode key={n} node={c} pattern={pattern} />);
  }
  const src = pattern.slice(node.start, node.end) || "(empty)";
  let text;
  if (parentAlt) text = `option ${optionIndex + 1}${node.type === "seq" && node.items.length > 1 ? ", in order:" : ""}`;
  else if (node.type === "quant") text = describeAtom(node);
  else if (node.type === "group") text = `${describeAtom(node)}${node.capture ? " (remembered)" : ""}, containing:`;
  else if (node.type === "alt") text = "either…";
  else text = describeAtom(node);

  const kids =
    parentAlt && node.type === "seq"
      ? node.items.length > 1
        ? node.items
        : []
      : node.type === "quant" && ["char", "any", "class"].includes(node.body.type)
        ? [node.body]
        : children(node);

  return (
    <li className="mt-1.5">
      <div className="flex flex-wrap items-baseline gap-2 text-sm">
        <code className="rounded bg-bg px-1.5 py-0.5 font-mono text-accent">{src}</code>
        <span className="text-muted">{text}</span>
      </div>
      {kids.length > 0 && (
        <ul className="ml-3 border-l border-line pl-4">
          {kids.map((c, n) =>
            node.type === "alt" ? (
              <TreeNode key={n} node={c} pattern={pattern} parentAlt optionIndex={n} />
            ) : (
              <TreeNode key={n} node={c} pattern={pattern} />
            )
          )}
        </ul>
      )}
    </li>
  );
}

function SentenceVisual({ pattern, ast }) {
  return (
    <div className="rounded-xl border border-line p-4">
      <div className="text-sm text-muted">Find a spot in the text where you can match, in order:</div>
      <ul className="mt-2">
        <TreeNode node={ast} pattern={pattern} />
      </ul>
    </div>
  );
}

/* ---------- Step 3: the trace scrubber ---------- */

const SPEEDS = { slow: 700, normal: 320, fast: 90 };

function TraceScrubber({ pattern, str, result }) {
  const { events } = result;
  const [idx, setIdx] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState("normal");

  // Start position for every event (where the current attempt began).
  const starts = useMemo(() => {
    const out = [];
    for (const e of events) out.push(e.kind === "start" ? e.pos : (out.at(-1) ?? 0));
    return out;
  }, [events]);

  // Playback stops by itself at the last event.
  const isPlaying = playing && idx < events.length - 1;

  useEffect(() => {
    if (!isPlaying) return;
    const t = setTimeout(() => setIdx((n) => n + 1), SPEEDS[speed]);
    return () => clearTimeout(t);
  }, [isPlaying, idx, speed]);

  const ev = events[idx];
  if (!ev) return null;
  const style = KIND_STYLE[ev.kind];
  const start = starts[idx];
  const cells = [...str.split(""), null]; // null = end-of-text cell

  return (
    <div className="space-y-4">
      {/* Pattern with active token */}
      <div>
        <div className="mb-1 text-xs text-muted">Pattern: the engine is working on the highlighted part</div>
        <div className="thin-scroll overflow-x-auto rounded-xl border border-line bg-bg p-3 font-mono text-xl">
          {pattern.split("").map((c, n) => {
            const active = ev.node && n >= ev.node.start && n < ev.node.end;
            return (
              <span
                key={n}
                className="rounded-sm transition-colors"
                style={active ? { background: style.color, color: "#ffffff" } : { color: "var(--muted)" }}
              >
                {c}
              </span>
            );
          })}
        </div>
      </div>

      {/* String with pointer */}
      <div>
        <div className="mb-1 text-xs text-muted">Your text: ▼ marks where the engine is looking</div>
        <div className="thin-scroll flex flex-wrap gap-y-3 overflow-x-auto rounded-xl border border-line bg-bg p-3 pt-6 font-mono">
          {cells.map((c, n) => {
            const here = n === ev.pos;
            const inAttempt = n >= start && n < ev.pos;
            return (
              <div key={n} className="relative">
                {here && (
                  <motion.div
                    layoutId="regex-pointer"
                    className="absolute -top-5 left-1/2 -translate-x-1/2 text-xs"
                    style={{ color: style.color }}
                  >
                    ▼
                  </motion.div>
                )}
                <div
                  className={`flex h-8 min-w-6 items-center justify-center border-y border-l border-line px-1 text-sm last:border-r ${
                    c === null ? "text-[10px] text-muted" : ""
                  }`}
                  style={{
                    background: here ? `color-mix(in srgb, ${style.color} 30%, transparent)` : inAttempt ? "rgba(21,149,209,0.1)" : undefined,
                  }}
                >
                  {c === null ? "end" : showChar(c)}
                </div>
                <div className="mt-0.5 text-center text-[9px] text-muted">{n}</div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Caption */}
      <motion.div
        key={idx}
        initial={{ opacity: 0.4 }}
        animate={{ opacity: 1 }}
        className="flex items-center gap-3 rounded-xl border border-line p-3 text-sm"
      >
        <span
          className="rounded px-2 py-0.5 text-[11px] font-semibold uppercase"
          style={{ background: `color-mix(in srgb, ${style.color} 20%, transparent)`, color: style.color }}
        >
          {style.label}
        </span>
        <span className="font-mono">{caption(ev, pattern, str)}</span>
      </motion.div>

      {/* Controls */}
      <div className="flex flex-wrap items-center gap-2">
        <button className="rounded-lg border border-line px-2.5 py-1.5 text-sm" onClick={() => (setPlaying(false), setIdx(0))}>
          ⏮
        </button>
        <button
          className="rounded-lg border border-line px-2.5 py-1.5 text-sm"
          onClick={() => (setPlaying(false), setIdx((n) => Math.max(0, n - 1)))}
        >
          ◀
        </button>
        <button
          className="rounded-lg bg-accent px-3 py-1.5 text-sm font-medium text-accent-ink"
          onClick={() => {
            if (idx >= events.length - 1) {
              setIdx(0);
              setPlaying(true);
            } else setPlaying(!isPlaying);
          }}
        >
          {isPlaying ? <Pause size={13} className="mr-1 inline -translate-y-px" /> : <Play size={13} className="mr-1 inline -translate-y-px" />}
          {isPlaying ? "Pause" : "Play trace"}
        </button>
        <button
          className="rounded-lg border border-line px-2.5 py-1.5 text-sm"
          onClick={() => (setPlaying(false), setIdx((n) => Math.min(events.length - 1, n + 1)))}
        >
          ▶
        </button>
        <button
          className="rounded-lg border border-line px-2.5 py-1.5 text-sm"
          onClick={() => (setPlaying(false), setIdx(events.length - 1))}
        >
          ⏭
        </button>
        <select
          value={speed}
          onChange={(e) => setSpeed(e.target.value)}
          className="rounded-lg border border-line bg-panel px-2 py-1.5 text-sm"
          aria-label="Playback speed"
        >
          <option value="slow">slow</option>
          <option value="normal">normal</option>
          <option value="fast">fast</option>
        </select>
        <span className="ml-auto font-mono text-xs text-muted">
          event {idx + 1} / {events.length}
        </span>
      </div>
      <input
        type="range"
        min={0}
        max={events.length - 1}
        value={idx}
        onChange={(e) => (setPlaying(false), setIdx(+e.target.value))}
        className="w-full"
        aria-label="Scrub through the trace"
      />
      {result.truncated && (
        <div className="text-xs text-warn">Long trace: showing the first {events.length.toLocaleString("en-US")} events.</div>
      )}
    </div>
  );
}

/* ---------- Step 4: backtracking ---------- */

function BacktrackVisual({ pattern, str, result }) {
  const bts = result.events.filter((e) => e.kind === "backtrack").slice(0, 6);
  const attempts = result.events.filter((e) => e.kind === "start").length;
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-3 gap-3">
        {[
          ["Character checks", result.steps, "text-text"],
          ["Backtracks", result.backtracks, "text-warn"],
          ["Start positions tried", attempts, "text-info"],
        ].map(([l, v, c]) => (
          <div key={l} className="rounded-xl border border-line p-4">
            <div className={`font-mono text-3xl font-semibold ${c}`}>{v.toLocaleString("en-US")}</div>
            <div className="mt-1 text-xs text-muted">{l}</div>
          </div>
        ))}
      </div>
      {bts.length ? (
        <div className="rounded-xl border border-line p-4">
          <div className="mb-2 text-xs text-muted">The first backtracks in your trace</div>
          <ul className="space-y-1.5 font-mono text-sm">
            {bts.map((e, n) => (
              <li key={n} className="text-warn">
                {caption(e, pattern, str)}
              </li>
            ))}
          </ul>
        </div>
      ) : (
        <div className="rounded-xl border border-line p-4 text-sm text-muted">
          Your pattern didn&apos;t need to backtrack on this text: every choice it made worked first time. Try{" "}
          <code className="text-text">\w+@</code> on <code className="text-text">reach me@x</code> to see it happen.
        </div>
      )}
    </div>
  );
}

/* ---------- Step 5: result ---------- */

function ResultVisual({ str, result }) {
  const m = result.match;
  if (!m) {
    return (
      <div className="rounded-xl bg-bad/10 p-5 text-bad">
        <div className="text-lg font-semibold">No match</div>
        <div className="mt-1 text-sm">
          {result.aborted
            ? "The engine gave up after too many steps. See Heavy day next."
            : `The engine tried every start position from 0 to ${str.length} and none worked.`}
        </div>
      </div>
    );
  }
  return (
    <div className="space-y-4">
      <div className="rounded-xl border border-line bg-bg p-4 font-mono text-lg">
        <span className="text-muted">{str.slice(0, m.index)}</span>
        <motion.span
          initial={{ backgroundColor: "rgba(21,149,209,0)" }}
          animate={{ backgroundColor: "rgba(21,149,209,0.18)" }}
          transition={{ duration: 0.6 }}
          className="rounded text-accent"
        >
          {m.text || "∅"}
        </motion.span>
        <span className="text-muted">{str.slice(m.end)}</span>
      </div>
      <div className="overflow-hidden rounded-xl border border-line text-sm">
        <table className="w-full">
          <tbody>
            <tr className="border-b border-line">
              <td className="w-40 bg-panel-2 px-3 py-2 text-muted">Full match</td>
              <td className="px-3 py-2 font-mono">
                &quot;{m.text}&quot; <span className="text-muted">at {m.index}–{m.end}</span>
              </td>
            </tr>
            {m.groups.map((g, n) => (
              <tr key={n} className="border-b border-line last:border-0">
                <td className="bg-panel-2 px-3 py-2 text-muted">Group #{n + 1}</td>
                <td className="px-3 py-2 font-mono">{g === undefined ? <span className="text-muted">not used</span> : `"${g}"`}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

/* ---------- Step 6: heavy day ---------- */

function HeavyDay() {
  const data = useMemo(() => {
    const evil = parse("^(a+)+$");
    const safe = parse("^a+$");
    const rows = [];
    for (let n = 6; n <= 20; n += 2) {
      const s = "a".repeat(n) + "!";
      const e = trace(evil, s, "", { maxSteps: 250000, maxEvents: 0 });
      const ok = trace(safe, s, "", { maxSteps: 250000, maxEvents: 0 });
      rows.push({ n, evil: e.steps, aborted: e.aborted, safe: ok.steps });
    }
    return rows;
  }, []);
  const max = Math.max(...data.map((r) => r.evil));
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-4 text-sm">
        <span>
          <span className="mr-1.5 inline-block h-2.5 w-2.5 rounded-sm bg-bad" />
          <code>^(a+)+$</code> (nested quantifiers)
        </span>
        <span>
          <span className="mr-1.5 inline-block h-2.5 w-2.5 rounded-sm bg-good" />
          <code>^a+$</code> (same meaning, safe)
        </span>
      </div>
      <div className="space-y-2 rounded-xl border border-line p-4">
        {data.map((r, idx) => (
          <div key={r.n} className="grid grid-cols-[110px_1fr] items-center gap-3 text-xs">
            <code className="text-muted">
              {"a".repeat(Math.min(r.n, 6))}
              {r.n > 6 ? `…×${r.n}` : ""}!
            </code>
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <div className="flex-1">
                  <motion.div
                    className="h-3 rounded-sm bg-bad"
                    initial={{ width: 0 }}
                    animate={{ width: `${Math.max(0.5, (r.evil / max) * 100)}%` }}
                    transition={{ delay: idx * 0.15, duration: 0.5 }}
                  />
                </div>
                <span className="w-32 shrink-0 font-mono">
                  {r.evil.toLocaleString("en-US")}
                  {r.aborted ? "+ gave up" : ""}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <div className="flex-1">
                  <div className="h-1.5 rounded-sm bg-good" style={{ width: `${Math.max(0.5, (r.safe / max) * 100)}%` }} />
                </div>
                <span className="w-32 shrink-0 font-mono text-muted">{r.safe.toLocaleString("en-US")}</span>
              </div>
            </div>
          </div>
        ))}
      </div>
      <div className="text-xs text-muted">
        Steps measured live by this page&apos;s trace engine on the text <code>aaa…a!</code>. Each extra pair of
        &quot;a&quot;s roughly quadruples the work.
      </div>
    </div>
  );
}

/* ---------- Step 7: recap ---------- */

function RecapVisual() {
  const items = [
    ["Tokens, in order", "A regex is a little program: each token is one instruction."],
    ["Left to right, every start", "If a match fails at position 0, the engine slides to 1, 2, 3… until one works."],
    ["Greedy grabs, then gives back", "+ and * take as much as they can, then backtrack one step at a time."],
    ["Beware nested quantifiers", "Patterns like (a+)+ can explode exponentially: a ReDoS bug waiting to happen."],
  ];
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      {items.map(([t, d], idx) => (
        <motion.div
          key={t}
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: idx * 0.1 }}
          className="rounded-xl border border-line p-4"
        >
          <div className="font-semibold">
            <Check size={15} className="mr-1.5 inline -translate-y-px text-good" />
            {t}
          </div>
          <div className="mt-1 text-sm text-muted">{d}</div>
        </motion.div>
      ))}
    </div>
  );
}

/* ---------- Isometric scene ---------- */

function RegexWorld({ step, pattern, parsed, result }) {
  const tokens = topTokens(parsed.ast).slice(0, 5);
  const matched = !!result.match;
  const fmt = (v) => v.toLocaleString("en-US");
  const nodes = [
    {
      id: "pattern",
      from: 0,
      props: (s) => ({ x: 0, y: 60, w: 70, d: 55, h: 30, color: "#1595d1", Icon: Regex, label: "pattern", glow: s === 0 || s === 1 }),
    },
    {
      id: "text",
      from: 0,
      props: (s) => ({ x: 150, y: -110, w: 70, d: 55, h: 30, color: "#0f9d9a", Icon: FileText, label: "your text", glow: s === 0 || s === 3 }),
    },
    {
      id: "engine",
      from: 0,
      props: (s) => ({
        x: 170,
        y: 40,
        w: 80,
        d: 80,
        h: 60,
        color: s === 6 ? "#dc3545" : "#0b6f9e",
        Icon: Cog,
        label: "engine",
        sub: s === 6 ? "(a+)+ · stuck" : s === 4 ? `${fmt(result.backtracks)} backtracks` : s >= 3 ? `${fmt(result.steps)} checks` : "backtracking",
        glow: s === 0 || s === 3 || s === 4 || s === 6,
      }),
    },
    ...tokens.map((t, k) => ({
      id: `tok-${k}`,
      from: 1,
      props: (s) => ({
        x: -10 + k * 46,
        y: 160,
        w: 38,
        d: 38,
        h: 12,
        color: TOKEN_COLORS[k % TOKEN_COLORS.length],
        label: shortTok(pattern.slice(t.start, t.end)),
        glow: s === 1 || s === 2 ? undefined : false,
      }),
    })),
    {
      id: "result",
      from: 5,
      props: (s) => ({
        x: 300,
        y: 125,
        w: 70,
        d: 55,
        h: 30,
        color: matched ? "#198754" : "#dc3545",
        Icon: Target,
        label: matched ? "match" : "no match",
        sub: matched ? `“${shortText(result.match.text)}”` : null,
        glow: s === 5,
      }),
    },
  ];
  const flows = [
    { id: "p-e", at: [0], props: { from: iso(70, 87, 20), to: iso(190, 100, 40), kind: "request", bend: 20, label: "your pattern" } },
    { id: "t-e", at: [0, 3], props: { from: iso(185, -55, 12), to: iso(210, 60, 60), kind: "info", bend: -25, label: "1 char at a time", labelAt: 0.4 } },
    { id: "p-tok", at: [1], props: { from: iso(35, 115, 12), to: iso(10, 165, 12), kind: "request", bend: 15, label: "split", labelAt: 0.5 } },
    { id: "tok-e", at: [2], props: { from: iso(110, 175, 12), to: iso(200, 110, 25), kind: "request", bend: -20, label: "read as a recipe" } },
    { id: "back", at: [4], props: { from: iso(230, 50, 55), to: iso(200, -60, 20), kind: "backtrack", bend: 30, label: "give back · retry" } },
    { id: "e-r", at: [5], props: { from: iso(250, 110, 15), to: iso(320, 150, 25), kind: matched ? "response" : "danger", bend: -15, label: matched ? "result" : "fail" } },
  ];
  return <World step={step} nodes={nodes} flows={flows} viewBox="-210 -150 640 450" />;
}

function shortTok(t) {
  return t.length > 6 ? `${t.slice(0, 5)}…` : t;
}

/* ---------- Lesson builder ---------- */

export function buildRegexLesson({ pattern, flags, str, parsed, result }) {
  const attempts = result.events.filter((e) => e.kind === "start").length;
  const fmt = (v) => v.toLocaleString("en-US");
  const chipsAt = (n) => [
    { Icon: Regex, label: "Tokens", value: n >= 1 ? String(topTokens(parsed.ast).length) : null },
    { Icon: Footprints, label: "Char checks", value: n >= 3 ? fmt(result.steps) + (result.aborted ? "+" : "") : null },
    { Icon: Undo2, label: "Backtracks", value: n >= 4 ? fmt(result.backtracks) : null, tone: n >= 4 && result.backtracks > 50 ? "bad" : undefined },
    { Icon: Cog, label: "Start positions", value: n >= 3 ? fmt(attempts) : null },
    {
      Icon: Target,
      label: "Result",
      value: n >= 5 ? (result.match ? `“${shortText(result.match.text)}”` : "no match") : null,
      tone: n >= 5 ? (result.match ? "good" : "bad") : undefined,
      highlight: n >= 5,
    },
  ];

  const steps = [
    {
      label: "The question",
      tag: "problem",
      title: "Why does this pattern match?",
      body: (
        <>
          <p>
            You wrote <code className="text-accent">/{pattern}/{flags}</code> and it {result.match ? "matched" : "didn't match"}. But
            what did the engine actually do to get there?
          </p>
          <p>Let's open it up and watch it work on your own text, one character at a time.</p>
        </>
      ),
      changes: ["Your pattern", "Your text", "The regex engine that walks one through the other"],
      keyIdea: "A regex engine is a tiny machine: pattern and text go in, a match (or no match) comes out.",
    },
    {
      label: "Tokens",
      tag: "concept",
      title: "Split into tokens",
      body: "The engine first reads your pattern as a list of small instructions called tokens.",
      stage: <TokensVisual pattern={pattern} ast={parsed.ast} />,
      changes: [`Pattern split into ${topTokens(parsed.ast).length} tokens`],
      keyIdea: "A regex is a tiny program. Each token is one instruction the engine runs.",
    },
    {
      label: "Sentence",
      tag: "concept",
      title: "Read it as a sentence",
      body: "Here's your whole pattern in plain English, including what's nested inside groups.",
      stage: <SentenceVisual pattern={pattern} ast={parsed.ast} />,
      changes: ["Tokens read left to right, like a recipe"],
    },
    {
      label: "Walk",
      tag: "try it",
      title: "Watch the engine walk",
      body: (
        <>
          Press <span className="text-text">Play trace</span> on the stage. This is the real step-by-step run of your
          pattern on your text{flags.includes("g") ? " (first match only)" : ""}: every check, every miss, every backtrack.
        </>
      ),
      stage: <TraceScrubber key={`${pattern}\u0000${flags}\u0000${str}`} pattern={pattern} str={str} result={result} />,
      changes: [`${fmt(result.steps)} character checks`, `${fmt(attempts)} start positions tried`],
      keyIdea: "The engine checks one character at a time, and starts over one position later when an attempt fails.",
    },
    {
      label: "Backtrack",
      tag: "concept",
      title: "Backtracking",
      body: "When a later token fails, the engine goes back and tries a different choice for an earlier one. That's backtracking.",
      stage: <BacktrackVisual pattern={pattern} str={str} result={result} />,
      changes: [result.backtracks ? `${fmt(result.backtracks)} backtracks: the engine gave chars back and retried` : "No backtracking needed on this input"],
      keyIdea: "Greedy quantifiers (+ and *) grab as much as possible first, then give characters back one by one.",
    },
    {
      label: "Result",
      tag: "concept",
      title: "The result",
      body: "Here's what the engine settled on, and what each capture group remembered.",
      stage: <ResultVisual str={str} result={result} />,
      changes: [result.match ? `Match found at position ${result.match.index}` : "No match anywhere in the text"],
    },
    {
      label: "Heavy day",
      tag: "watch out",
      title: "Heavy day: catastrophic backtracking",
      body: "Some patterns force the engine to try an exponential number of paths before it gives up. This has taken real sites down (ReDoS).",
      stage: <HeavyDay />,
      changes: ["Engine stuck on a nested quantifier", "Work doubles with every extra character"],
      keyIdea: "Avoid nested quantifiers like (a+)+ or (\w*)*. One pattern on one bad input can freeze a server.",
    },
    {
      label: "Recap",
      tag: "recap",
      title: "Rep complete",
      body: "Here's what to remember.",
      stage: <RecapVisual />,
      changes: ["The full loop: tokens, walk, backtrack, result"],
    },
  ].map((s, n) => ({ ...s, chips: chipsAt(n) }));

  return {
    lesson: {
      crumb: "Form check / Text & Patterns / Regex",
      title: "How a Regex Finds a Match",
      subtitle: "Follow the engine through your own pattern and text, backtracks and all.",
      minutes: 7,
      level: "Intermediate",
      world: (i) => <RegexWorld step={i} pattern={pattern} parsed={parsed} result={result} />,
      legend: [
        { color: "#1595d1", label: "pattern" },
        { color: "#0f9d9a", label: "text" },
        { color: "#b86e00", label: "backtrack" },
        { color: "#198754", label: "match" },
        { color: "#dc3545", label: "fail" },
      ],
      learn: [
        { text: "How a pattern is split into tokens", step: 1 },
        { text: "How the engine walks your text", step: 3 },
        { text: "What backtracking is and when it happens", step: 4 },
        { text: "How capture groups remember text", step: 5 },
        { text: "How one regex can freeze a server (ReDoS)", step: 6 },
      ],
    },
    steps,
  };
}

function shortText(s) {
  return s.length > 14 ? `${s.slice(0, 13)}…` : s;
}
