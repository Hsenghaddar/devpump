"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { BookOpen, CircleDot, Flag, Hash } from "lucide-react";
import LabShell, { LabPanel, Predict } from "@/components/labs/LabShell";
import { Tape } from "@/components/labs/Automaton";
import { EPS, enumerate, parseFormal, postOrder, show, thompson, toJs } from "./formalRegex";
import { runNfa } from "./nfa";

const PRESETS = [
  ["a(b+c)*d", "abccbd"],
  ["(a+b)*abb", "babb"],
  ["(0+1)*01", "1101"],
  ["a*b*", "aba"],
  ["(ab)*+c", "abab"],
];
const INK = "#102a3a";
const HOT = "#0b6f9e";

/* ---------- visuals ---------- */

const label = (n) => (n.type === "sym" ? n.value : n.type === "eps" ? EPS : n.type === "empty" ? "∅" : n.type === "union" ? "+" : n.type === "concat" ? "·" : "*");

/** Parse tree. `hot` = node id to highlight, `built` = ids already turned into NFA fragments. */
function RegexTree({ ast, hot, built }) {
  const nodes = [];
  let leaf = 0;
  const place = (n, depth) => {
    const kids = [n.left, n.right, n.inner].filter(Boolean);
    const placed = kids.map((k) => place(k, depth + 1));
    const x = placed.length ? placed.reduce((a, p) => a + p.x, 0) / placed.length : leaf++;
    const me = { n, x, depth, kids: placed };
    nodes.push(me);
    return me;
  };
  place(ast, 0);
  const W = Math.max(leaf, 1);
  const D = Math.max(...nodes.map((p) => p.depth)) + 1;
  const sx = (x) => 30 + (x / Math.max(W - 1, 1)) * (Math.max(W - 1, 1) * 54);
  const sy = (d) => 26 + d * 56;
  const width = Math.max(W * 54 + 20, 200);
  return (
    <svg viewBox={`0 0 ${width} ${D * 56 + 10}`} className="mx-auto block h-auto w-full" style={{ maxWidth: Math.min(width * 1.4, 640) }} role="img" aria-label="Parse tree of the regular expression">
      {nodes.map((p) =>
        p.kids.map((k) => <line key={`${p.n.id}-${k.n.id}`} x1={sx(p.x)} y1={sy(p.depth)} x2={sx(k.x)} y2={sy(k.depth)} stroke={INK} strokeWidth={2} />)
      )}
      {nodes.map((p) => {
        const isHot = p.n.id === hot;
        const isBuilt = built?.has(p.n.id);
        const op = !["sym", "eps", "empty"].includes(p.n.type);
        return (
          <g key={p.n.id}>
            <rect x={sx(p.x) - 17} y={sy(p.depth) - 15} width={34} height={30} rx={op ? 15 : 5} fill={isHot ? HOT : isBuilt ? "#7fd3a4" : op ? "#bd9fe0" : "#fff"} stroke={INK} strokeWidth={2.2} />
            <text x={sx(p.x)} y={sy(p.depth) + 5} textAnchor="middle" fontSize="15" fontWeight="800" fill={isHot ? "#fff" : INK} className="iso-text">
              {label(p.n)}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

/** Every NFA state as a chip; active ones filled. */
function StateChips({ nfa, active = [], verdict }) {
  return (
    <div className="flex flex-wrap justify-center gap-1.5 py-2" aria-label={`Active states: ${active.join(", ") || "none"}`}>
      {nfa.states.map((q) => {
        const on = active.includes(q);
        const acc = nfa.accept.includes(q);
        const bg = on ? (verdict === undefined ? HOT : verdict ? "#198754" : "#dc3545") : "#fff";
        return (
          <span
            key={q}
            className={`flex h-9 w-9 items-center justify-center rounded-full border-2 border-ink font-mono text-xs font-bold ${on ? "text-white" : "text-ink"} ${acc ? "ring-2 ring-ink ring-offset-2" : ""}`}
            style={{ background: bg }}
          >
            {q}
          </span>
        );
      })}
    </div>
  );
}

function Transitions({ nfa }) {
  const rows = nfa.states.flatMap((q) => Object.entries(nfa.delta[q]).flatMap(([a, ts]) => ts.map((t) => ({ q, a: a || EPS, t }))));
  return (
    <div className="grid grid-cols-2 gap-1 font-mono text-xs sm:grid-cols-4">
      {rows.map((r, i) => (
        <span key={i} className={`rounded border-[1.5px] px-1.5 py-0.5 ${r.a === EPS ? "border-ink/30 text-muted" : "border-ink font-bold text-ink"}`}>
          {r.q} —{r.a}→ {r.t}
        </span>
      ))}
    </div>
  );
}

const RULES = {
  sym: (n) => `A symbol ${n.value}: two new states joined by a ${n.value}-arrow.`,
  eps: () => "ε: two new states joined by an ε-arrow.",
  empty: () => "∅: two new states with no arrow between them, so nothing gets through.",
  concat: () => "Concatenation: join the first fragment's end to the second's start with ε. No new states.",
  union: () => "Union: a new start with ε-arrows into both fragments, and both ends ε into a new end. +2 states.",
  star: () => "Star: a new start and end, an ε to skip entirely, and an ε loop from the inner end back to its start. +2 states.",
};

/* ---------- lesson ---------- */

function buildChapter({ parsed, nfa, frags, word, run, samples, prediction }) {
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
  const tree = (hot, built) => <RegexTree ast={parsed.ast} hot={hot} built={built} />;
  const shownWord = word || EPS;

  push("1 · Notation", tree(), {}, {
    label: "Notation",
    tag: "concept",
    title: "Six pieces build every regular expression",
    body: (
      <p>
        <code>∅</code> matches nothing, <code>ε</code> matches only the empty string, a symbol <code>a</code> matches itself. Then three
        operators: union <code>r + s</code> (either), concatenation <code>rs</code> (one then the other), and star <code>r*</code> (zero or more
        copies).
      </p>
    ),
    keyIdea: "A regular expression describes a language: a set of strings.",
    changes: [`Your expression: ${parsed.text}`, `Alphabet: {${parsed.alphabet.join(", ")}}`],
  });

  push("2 · Precedence", tree(), {}, {
    label: "Precedence",
    tag: "concept",
    title: `Read it as ${show(parsed.ast)}`,
    body: "Star binds tightest, then concatenation, then union, just like powers, times and plus in arithmetic. So ab* means a(b*), and ab+c means (ab)+c. The tree shows how your expression groups.",
    keyIdea: "*  >  concatenation  >  +",
    changes: ["Purple circles: operators", "White boxes: symbols"],
  });

  push("3 · Language", tree(), {}, {
    label: "Language",
    tag: "try it",
    title: `L(${parsed.text}): the shortest strings`,
    body: samples.length ? "Every string up to length 4 that your expression matches, shortest first." : "Nothing up to length 4 matches. If the expression contains ∅ in a concatenation, the language may be empty.",
    changes: [samples.length ? `${samples.length} strings found` : "Empty so far"],
    stage: (
      <div className="flex flex-wrap gap-1.5">
        {samples.map((w) => (
          <span key={w || "eps"} className="brut-sm bg-[#7fd3a4] px-2 py-0.5 font-mono text-sm font-bold text-ink">
            {w || EPS}
          </span>
        ))}
      </div>
    ),
  });

  const order = postOrder(parsed.ast);
  const shownNodes = order.length > 14 ? order.filter((n) => !["sym", "eps", "empty"].includes(n.type)) : order;
  const built = new Set();
  push("4 · To an NFA", tree(), { states: 0 }, {
    label: "Thompson",
    tag: "concept",
    title: "Thompson's construction: one small NFA per node",
    body: "Build bottom-up. Each leaf gets a two-state NFA; each operator glues its children's fragments together with ε-arrows. Every fragment has exactly one start and one end.",
    changes: [`${order.length} nodes to build`],
  });
  for (const n of shownNodes) {
    for (const m of postOrder(n)) built.add(m.id);
    const snapshot = new Set(built);
    push("4 · To an NFA", tree(n.id, snapshot), { states: frags[n.id].total }, {
      label: label(n),
      tag: "try it",
      title: `Build ${show(n)}`,
      body: RULES[n.type](n),
      changes: [`+${frags[n.id].added} states`, `Total so far: ${frags[n.id].total}`, `Fragment: ${frags[n.id].start} → ${frags[n.id].end}`],
    });
  }
  push("4 · To an NFA", <StateChips nfa={nfa} />, { states: nfa.states.length }, {
    label: "ε-NFA",
    tag: "recap",
    title: `Done: an ε-NFA with ${nfa.states.length} states`,
    body: `Start state ${nfa.start}, accepting state ${nfa.accept[0]}. It's big and full of ε-arrows, but it's mechanical: any regular expression becomes an NFA this way.`,
    stage: <Transitions nfa={nfa} />,
    changes: [`Start: ${nfa.start}`, `Accept: ${nfa.accept[0]}`],
  });

  if (run.ok) {
    push("5 · Membership", <StateChips nfa={nfa} active={run.start} />, { states: nfa.states.length, active: run.start.length }, {
      label: "Start set",
      tag: "try it",
      title: `Is ${shownWord} in the language? Start with ε-closure(${nfa.start})`,
      body: prediction ? `You predicted “${prediction}”. Active states before reading anything: ${run.start.join(", ")}.` : `Active states before reading anything: ${run.start.join(", ")}. Make a prediction above first.`,
      changes: [`${run.start.length} active states`],
      stage: <Tape input={word} consumed={0} />,
    });
    run.moves.forEach((m, k) => {
      push("5 · Membership", <StateChips nfa={nfa} active={m.to} />, { states: nfa.states.length, active: m.to.length, read: k + 1 }, {
        label: `Read ${m.symbol}`,
        tag: "try it",
        title: `Read “${m.symbol}”: ${m.to.length} active states`,
        body: m.to.length ? `Follow every ${m.symbol}-arrow from the active states, then take the ε-closure.` : "No active state has a matching arrow. Every branch died, so the rest of the input can't help.",
        changes: [`move → {${m.moved.join(", ")}}`, `closure → {${m.to.join(", ")}}`],
        stage: <Tape input={word} consumed={k + 1} />,
      });
    });
    const right = prediction ? (run.accepted ? "accept" : "reject") === prediction : null;
    push("5 · Membership", <StateChips nfa={nfa} active={run.final} verdict={run.accepted} />, { verdict: run.accepted, active: run.final.length }, {
      label: "Verdict",
      tag: run.accepted ? "recap" : "watch out",
      title: run.accepted ? `${shownWord} ∈ L: accepted` : `${shownWord} ∉ L: rejected`,
      body: `${run.accepted ? `State ${nfa.accept[0]} is in the final set.` : `State ${nfa.accept[0]} isn't in the final set.`} ${right === null ? "" : right ? "Your prediction was right." : "Your prediction was off."}`,
      changes: [`Final set has ${run.final.length} states`],
    });
  }

  push("6 · Formal vs code", tree(), {}, {
    label: "vs JS",
    tag: "watch out",
    title: "Course notation is not JavaScript regex",
    body: (
      <>
        <p>
          In the course, <code>+</code> means union. In JavaScript, <code>+</code> means “one or more” and union is <code>|</code>. A formal expression
          also describes <em>whole</em> strings, while JavaScript finds a match anywhere unless you anchor it with <code>^…$</code>.
        </p>
        <p>
          Your expression in JavaScript: <code>/^{toJs(parsed.ast)}$/</code>. Try it in the <Link href="/lifts/regex" className="font-semibold text-accent underline">Regex Tester</Link>.
        </p>
      </>
    ),
    changes: ["Formal + = JS |", "Formal r⁺ = rr* = JS r+", "Formal = full-string match"],
  });

  push("Recap", tree(), {}, {
    label: "Recap",
    tag: "recap",
    title: "Chapter recap: Regular Expressions",
    body: (
      <ol className="list-decimal space-y-1 pl-5">
        <li>∅, ε and symbols, combined with +, concatenation and *.</li>
        <li>Precedence: * before concatenation before +.</li>
        <li>Thompson's construction turns any regex into an ε-NFA.</li>
        <li>Membership = run that NFA with ε-closures.</li>
        <li>Regular expressions and finite automata describe the same languages.</li>
      </ol>
    ),
    changes: ["Next chapter: Grammars"],
  });

  const chips = (i) => {
    const m = meta[i];
    return [
      { Icon: BookOpen, label: "Part", value: m.part, highlight: true },
      { Icon: Hash, label: "NFA states", value: m.states === undefined ? null : String(m.states) },
      { Icon: CircleDot, label: "Active", value: m.active === undefined ? null : String(m.active) },
      { Icon: Flag, label: "Verdict", value: m.verdict === undefined ? null : m.verdict ? "accept" : "reject", tone: m.verdict === undefined ? undefined : m.verdict ? "good" : "bad" },
    ];
  };

  return {
    lesson: {
      crumb: "COSC 421 / Chapter 2",
      title: "Regular Expressions",
      subtitle: `From ${parsed.text} to an ε-NFA, then test ${shownWord}.`,
      minutes: 14,
      level: "Core",
      legend: [
        { color: "#bd9fe0", label: "operator" },
        { color: "#7fd3a4", label: "built" },
        { color: HOT, label: "current / active" },
      ],
      learn: [
        { text: "Read regex notation and precedence", step: starts["2 · Precedence"] },
        { text: "List strings in a regex's language", step: starts["3 · Language"] },
        { text: "Convert a regex to an ε-NFA", step: starts["4 · To an NFA"] + 1 },
        { text: "Test membership with the NFA", step: starts["5 · Membership"] ?? starts["6 · Formal vs code"] },
        { text: "Translate course notation to JavaScript", step: starts["6 · Formal vs code"] },
      ],
      world: (i) => worlds[i],
    },
    steps: steps.map((s, i) => ({ ...s, chips: chips(i) })),
  };
}

/* ---------- lab ---------- */

export default function RegularExpressionsLab({ program, course, lesson }) {
  const [src, setSrc] = useState(PRESETS[0][0]);
  const [word, setWord] = useState(PRESETS[0][1]);
  const [pred, setPred] = useState({ key: null, value: null });
  const key = `${src}\u0000${word}`;
  const prediction = pred.key === key ? pred.value : null;

  const parsed = useMemo(() => parseFormal(src), [src]);
  const machine = useMemo(() => {
    if (!parsed.ok) return null;
    const alphabet = parsed.alphabet.length ? parsed.alphabet : ["a"];
    const { nfa, frags } = thompson(parsed.ast, alphabet);
    return { nfa, frags, samples: enumerate(nfa, runNfa, 4) };
  }, [parsed]);
  const run = useMemo(() => (machine ? runNfa(machine.nfa, word) : null), [machine, word]);
  const wordError = run && !run.ok ? `“${word[run.index]}” isn't in this expression's alphabet {${machine.nfa.alphabet.join(", ")}}, so the string can't be in the language.` : null;
  const built = useMemo(
    () => (machine && run ? buildChapter({ parsed, nfa: machine.nfa, frags: machine.frags, word, run, samples: machine.samples, prediction }) : null),
    [parsed, machine, word, run, prediction]
  );
  const reason = !parsed.ok ? `Fix the expression first: ${parsed.error}` : null;

  return (
    <LabShell program={program} course={course} lesson={lesson} built={built} disabledReason={reason} resetKey={key}>
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
        <LabPanel title={parsed.ok ? `Parse tree: ${show(parsed.ast)}` : "Parse tree"}>
          {parsed.ok ? <RegexTree ast={parsed.ast} /> : <p className="text-sm text-muted">Fix the expression to see its tree.</p>}
          {machine && (
            <div className="mt-4">
              <div className="label-mono font-bold text-ink">Shortest strings in the language</div>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {machine.samples.length ? (
                  machine.samples.map((w) => (
                    <button key={w || "eps"} onClick={() => setWord(w)} className="brut-sm brut-press bg-[#7fd3a4] px-2 py-0.5 font-mono text-sm font-bold text-ink">
                      {w || EPS}
                    </button>
                  ))
                ) : (
                  <span className="text-sm text-muted">None up to length 4.</span>
                )}
              </div>
            </div>
          )}
        </LabPanel>
        <div className="space-y-5">
          <LabPanel title="Your expression">
            <label className="block text-sm font-semibold text-ink">
              Regular expression (course notation: + for union, ε, ∅)
              <input
                value={src}
                onChange={(e) => setSrc(e.target.value.slice(0, 40))}
                spellCheck={false}
                className="mt-1 w-full rounded-md border-2 border-ink bg-white px-3 py-2 font-mono text-lg outline-none focus:ring-4 focus:ring-accent-bright/30"
              />
            </label>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {["ε", "∅"].map((c) => (
                <button key={c} onClick={() => setSrc((s) => s + c)} className="brut-sm brut-press bg-white px-2 py-0.5 font-mono text-sm font-bold text-ink" aria-label={`Insert ${c}`}>
                  + {c}
                </button>
              ))}
              {PRESETS.map(([r, w]) => (
                <button
                  key={r}
                  onClick={() => {
                    setSrc(r);
                    setWord(w);
                  }}
                  className={`brut-sm brut-press px-2 py-0.5 font-mono text-sm font-bold ${r === src ? "bg-ink text-white" : "bg-white text-ink"}`}
                >
                  {r}
                </button>
              ))}
            </div>
            <label className="mt-3 block text-sm font-semibold text-ink">
              Test string
              <input
                value={word}
                onChange={(e) => setWord(e.target.value.slice(0, 14))}
                spellCheck={false}
                className="mt-1 w-full rounded-md border-2 border-ink bg-white px-3 py-2 font-mono text-lg outline-none focus:ring-4 focus:ring-accent-bright/30"
              />
            </label>
            {(reason || wordError) && (
              <p role="alert" className="brut-sm mt-3 bg-[#f4a3a3] px-3 py-2 text-sm font-semibold text-ink">
                {reason || wordError}
              </p>
            )}
          </LabPanel>
          <LabPanel title="Predict, then check">
            <Predict value={prediction} onChange={(v) => setPred({ key, value: v })} verdict={run ? run.ok && run.accepted : null} disabled={!run} />
            <p className="mt-3 text-sm text-body">Is the test string in the language? Guess, then use Form check to watch the ε-NFA decide.</p>
          </LabPanel>
        </div>
      </div>
    </LabShell>
  );
}
