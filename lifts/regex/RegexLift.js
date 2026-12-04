"use client";

import { useMemo, useState } from "react";
import LiftShell from "@/components/LiftShell";
import { getLift } from "@/lib/lifts";
import { UnsupportedError, parse, trace } from "./engine";
import { TOKEN_COLORS, buildRegexLesson } from "./steps";

const SAMPLE = {
  pattern: String.raw`(\w+)@(\w+)\.com`,
  flags: "g",
  str: "reach me at sam@devpump.com or lift@gym.com",
};

const FLAG_INFO = {
  g: "global: find all matches",
  i: "ignore case",
  m: "multiline: ^ and $ match at line breaks",
  s: "dotAll: . matches line breaks",
};

function nativeMatches(pattern, flags, str) {
  let re;
  try {
    re = new RegExp(pattern, flags);
  } catch (e) {
    return { error: e.message.replace(/^Invalid regular expression: /, "") };
  }
  const out = [];
  if (flags.includes("g")) {
    let m;
    let guard = 0;
    while ((m = re.exec(str)) && guard++ < 1000) {
      out.push(m);
      if (m[0] === "") re.lastIndex++;
    }
  } else {
    const m = re.exec(str);
    if (m) out.push(m);
  }
  return { matches: out };
}

function Highlighted({ str, matches }) {
  const parts = [];
  let last = 0;
  matches.forEach((m, n) => {
    if (m.index > last) parts.push(<span key={`t${n}`}>{str.slice(last, m.index)}</span>);
    parts.push(
      <mark
        key={`m${n}`}
        className="rounded px-0.5 text-white"
        style={{ background: n % 2 ? "var(--purple)" : "var(--accent)" }}
      >
        {m[0] || "∅"}
      </mark>
    );
    last = m.index + m[0].length;
  });
  parts.push(<span key="end">{str.slice(last)}</span>);
  return <>{parts}</>;
}

export default function RegexLift() {
  const lift = getLift("regex");
  const [pattern, setPattern] = useState(SAMPLE.pattern);
  const [flags, setFlags] = useState(SAMPLE.flags);
  const [str, setStr] = useState(SAMPLE.str);

  const native = useMemo(() => nativeMatches(pattern, flags, str), [pattern, flags, str]);

  // Form check: parse + trace with our engine.
  const fc = useMemo(() => {
    if (!pattern) return { reason: "Type a pattern first." };
    if (native.error) return { reason: `Fix the pattern first: ${native.error}` };
    try {
      const parsed = parse(pattern);
      const result = trace(parsed, str, flags);
      return { lesson: buildRegexLesson({ pattern, flags, str, parsed, result }) };
    } catch (e) {
      if (e instanceof UnsupportedError) {
        return { reason: `Form check can't trace ${e.message} yet. The tester above still works.` };
      }
      return { reason: `Form check couldn't read this pattern: ${e.message}` };
    }
  }, [pattern, flags, str, native.error]);

  const toggleFlag = (f) => setFlags((cur) => (cur.includes(f) ? cur.replace(f, "") : cur + f));
  const matches = native.matches ?? [];
  const groupCount = matches[0] ? matches[0].length - 1 : 0;

  return (
    <LiftShell lift={lift} lesson={fc.lesson ?? null} formCheckDisabledReason={fc.reason}>
      <div className="space-y-4">
        {/* Pattern row */}
        <div className="brut p-4">
          <div className="mb-2 flex items-center justify-between text-xs text-muted">
            <span className="font-semibold uppercase tracking-widest text-text">Pattern</span>
            <button
              className="hover:text-text"
              onClick={() => {
                setPattern(SAMPLE.pattern);
                setFlags(SAMPLE.flags);
                setStr(SAMPLE.str);
              }}
            >
              sample
            </button>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex min-w-0 flex-1 items-center rounded-md border-2 border-ink bg-white px-3 font-mono text-ink focus-within:ring-4 focus-within:ring-accent-bright/30">
              <span className="text-muted">/</span>
              <input
                value={pattern}
                onChange={(e) => setPattern(e.target.value)}
                spellCheck={false}
                placeholder="your pattern"
                aria-label="Regex pattern"
                className="min-w-0 flex-1 bg-transparent px-1 py-2.5 text-lg outline-none"
              />
              <span className="text-muted">/{flags}</span>
            </div>
            <div className="flex gap-1">
              {Object.entries(FLAG_INFO).map(([f, info]) => (
                <button
                  key={f}
                  title={info}
                  onClick={() => toggleFlag(f)}
                  className={`brut-sm brut-press h-10 w-10 font-mono text-sm font-bold ${
                    flags.includes(f) ? "bg-accent text-white" : "bg-white text-ink"
                  }`}
                >
                  {f}
                </button>
              ))}
            </div>
          </div>
          {native.error && <div className="mt-3 rounded-lg bg-bad/10 px-3 py-2 text-sm text-bad">{native.error}</div>}
        </div>

        <div className="grid gap-4 lg:grid-cols-2">
          <div className="brut p-4">
            <div className="mb-2 text-xs font-semibold uppercase tracking-widest">Test string</div>
            <textarea
              value={str}
              onChange={(e) => setStr(e.target.value)}
              spellCheck={false}
              rows={6}
              aria-label="Test string"
              className="w-full resize-y rounded-md border-2 border-ink bg-white p-3 font-mono text-sm text-ink outline-none focus:ring-4 focus:ring-accent-bright/30"
            />
            <div className="mt-3 text-xs text-muted">Highlighted</div>
            <div className="mt-1 min-h-10 whitespace-pre-wrap break-all rounded-md border-2 border-ink/25 bg-panel-2 p-3 font-mono text-sm text-ink">
              {native.error ? str : <Highlighted str={str} matches={matches} />}
            </div>
          </div>

          <div className="brut p-4">
            <div className="mb-2 flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-widest">Matches</span>
              <span className="rounded-full bg-accent-soft px-2 py-0.5 text-[11px] font-medium text-accent">
                {matches.length} {matches.length === 1 ? "match" : "matches"}
              </span>
            </div>
            {matches.length === 0 ? (
              <div className="rounded-lg bg-bg p-4 text-sm text-muted">{native.error ? "—" : "No matches."}</div>
            ) : (
              <div className="thin-scroll max-h-80 overflow-auto rounded-md border-2 border-ink">
                <table className="w-full text-sm">
                  <thead className="bg-panel-2 text-left text-xs text-muted">
                    <tr>
                      <th className="px-3 py-2">#</th>
                      <th className="px-3 py-2">Match</th>
                      <th className="px-3 py-2">At</th>
                      {Array.from({ length: groupCount }, (_, g) => (
                        <th key={g} className="px-3 py-2" style={{ color: TOKEN_COLORS[(g + 1) % TOKEN_COLORS.length] }}>
                          Group {g + 1}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="font-mono">
                    {matches.map((m, n) => (
                      <tr key={n} className="border-t border-line">
                        <td className="px-3 py-2 text-muted">{n + 1}</td>
                        <td className="px-3 py-2">{m[0] === "" ? <span className="text-muted">(empty)</span> : m[0]}</td>
                        <td className="px-3 py-2 text-muted">{m.index}</td>
                        {m.slice(1).map((g, gi) => (
                          <td key={gi} className="px-3 py-2">
                            {g ?? <span className="text-muted">—</span>}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      </div>
    </LiftShell>
  );
}
