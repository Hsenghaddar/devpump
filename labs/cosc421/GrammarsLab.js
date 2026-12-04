"use client";

import { useMemo, useState } from "react";
import { BookOpen, Flag, GitBranch, Ruler } from "lucide-react";
import LabShell, { LabPanel, Predict } from "@/components/labs/LabShell";
import { EPS, classify, isVar, leftmostDerivation, nullable, parseGrammar, removeNull, sampleStrings, showBody, showRules } from "./grammar";

const PRESETS = [
  { name: "xⁿ a* yⁿ", text: "S -> xSy | A\nA -> aA | ε", target: "xaay" },
  { name: "Balanced ( )", text: "S -> (S)S | ε", target: "(())()" },
  { name: "Regular", text: "S -> aS | bA\nA -> bA | ε", target: "abb" },
  { name: "aⁿbⁿ then c?", text: "S -> AB\nA -> aAb | ε\nB -> c | ε", target: "aabbc" },
  { name: "Expressions", text: "E -> E+T | T\nT -> T*F | F\nF -> (E) | x", target: "x+x*x" },
];
const INK = "#102a3a";
const HOT = "#0b6f9e";

/* ---------- parse tree from a leftmost derivation ---------- */

function buildTree(start, steps) {
  let id = 0;
  const root = { id: id++, sym: start, born: 0, kids: null, expandAt: null };
  let frontier = [root]; // variable/terminal leaves in order (ε leaves excluded)
  steps.forEach((s, k) => {
    const node = frontier[s.at];
    node.expandAt = k + 1;
    node.kids = s.body.length
      ? s.body.map((sym) => ({ id: id++, sym, born: k + 1, kids: null, expandAt: null }))
      : [{ id: id++, sym: EPS, born: k + 1, kids: null, expandAt: null, eps: true }];
    frontier = [...frontier.slice(0, s.at), ...node.kids.filter((c) => !c.eps), ...frontier.slice(s.at + 1)];
  });
  return root;
}

function ParseTree({ root, step, hotId }) {
  const nodes = [];
  let leaf = 0;
  const place = (n, depth) => {
    const kids = n.kids ? n.kids.map((k) => place(k, depth + 1)) : [];
    const x = kids.length ? (kids[0].x + kids.at(-1).x) / 2 : leaf++;
    const me = { n, x, depth, kids };
    nodes.push(me);
    return me;
  };
  place(root, 0);
  const W = Math.max(leaf, 1);
  const D = Math.max(...nodes.map((p) => p.depth)) + 1;
  const gap = 44;
  const width = Math.max(W * gap + 20, 160);
  const sx = (x) => 24 + x * gap;
  const sy = (d) => 22 + d * 50;
  const visible = (p) => p.n.born <= step;
  return (
    <svg viewBox={`0 0 ${width} ${D * 50 + 8}`} className="mx-auto block h-auto w-full" style={{ maxWidth: Math.min(width * 1.5, 640) }} role="img" aria-label="Parse tree">
      {nodes.filter(visible).map((p) =>
        p.kids.filter(visible).map((k) => <line key={`${p.n.id}-${k.n.id}`} x1={sx(p.x)} y1={sy(p.depth)} x2={sx(k.x)} y2={sy(k.depth)} stroke={INK} strokeWidth={2} />)
      )}
      {nodes.filter(visible).map((p) => {
        const v = isVar(p.n.sym);
        const hot = p.n.id === hotId;
        const pending = v && (p.n.expandAt === null || p.n.expandAt > step);
        return (
          <g key={p.n.id}>
            <rect
              x={sx(p.x) - 15}
              y={sy(p.depth) - 14}
              width={30}
              height={28}
              rx={v ? 14 : 4}
              fill={hot ? HOT : v ? (pending ? "#f2c35e" : "#bd9fe0") : p.n.eps ? "#e8f0f5" : "#7fd3a4"}
              stroke={INK}
              strokeWidth={2}
            />
            <text x={sx(p.x)} y={sy(p.depth) + 5} textAnchor="middle" fontSize="14" fontWeight="800" fill={hot ? "#fff" : INK} className="iso-text">
              {p.n.sym}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

function Form({ form, at, len }) {
  return (
    <div className="flex flex-wrap gap-0.5 font-mono text-lg">
      {form.map((s, i) => (
        <span key={i} className={`rounded px-1 font-bold ${i >= at && i < at + len ? "bg-accent text-white" : isVar(s) ? "bg-[#f2c35e] text-ink" : "text-ink"}`}>
          {s}
        </span>
      ))}
      {!form.length && <span className="text-muted">{EPS}</span>}
    </div>
  );
}

function Rules({ lines, title }) {
  return (
    <div>
      {title && <div className="label-mono mb-1 font-bold text-ink">{title}</div>}
      <div className="space-y-1 font-mono text-sm">
        {lines.map((l) => (
          <div key={l} className="brut-sm bg-white px-2 py-1 font-bold text-ink">
            {l}
          </div>
        ))}
      </div>
    </div>
  );
}

/* ---------- lesson ---------- */

function buildChapter({ g, target, deriv, samples, kind, nul, noNull, prediction }) {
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
  const rules = <Rules lines={showRules(g)} />;
  const shownTarget = target || EPS;
  const root = deriv.ok ? buildTree(g.start, deriv.steps) : buildTree(g.start, []);

  push("1 · Parts", rules, {}, {
    label: "G = (V,T,P,S)",
    tag: "concept",
    title: "A grammar is a set of rewrite rules",
    body: (
      <p>
        Variables <code>V = {"{"}
        {g.vars.join(", ")}
        {"}"}</code> (uppercase) get rewritten. Terminals <code>T = {"{"}
        {g.terminals.join(", ")}
        {"}"}</code> are the letters of finished strings. Productions <code>P</code> say what each variable can become. Start symbol{" "}
        <code>S = {g.start}</code>.
      </p>
    ),
    keyIdea: "A grammar generates strings; an automaton recognises them. Same languages, opposite directions.",
    changes: [`${g.vars.length} variables`, `${Object.values(g.rules).flat().length} productions`],
  });

  /* derivation */
  push("2 · Derivation", <ParseTree root={root} step={0} />, { form: g.start }, {
    label: "Goal",
    tag: "problem",
    title: `Can ${g.start} derive ${shownTarget}?`,
    body: prediction ? `You predicted “${prediction}”. A leftmost derivation always rewrites the leftmost variable first.` : "Predict accept or reject above. A leftmost derivation always rewrites the leftmost variable first.",
    changes: [`Start: ${g.start}`],
  });
  if (deriv.ok) {
    let prevForm = [g.start];
    deriv.steps.forEach((s, k) => {
      const nodeId = findExpanded(root, k + 1);
      push("2 · Derivation", <ParseTree root={root} step={k + 1} hotId={nodeId} />, { form: s.form.join("") || EPS, depth: k + 1 }, {
        label: `${s.var}→${showBody(s.body)}`,
        tag: "try it",
        title: `${prevForm.join("") || EPS} ⇒ ${s.form.join("") || EPS}`,
        body: `Rewrite the leftmost variable ${s.var} using ${s.var} → ${showBody(s.body)}.`,
        changes: [`${s.var} → ${showBody(s.body)}`, s.form.some(isVar) ? `Still to rewrite: ${s.form.filter(isVar).join(", ")}` : "No variables left: a finished string"],
        stage: <Form form={s.form} at={s.at} len={s.body.length} />,
      });
      prevForm = s.form;
    });
  }
  const right = prediction ? (deriv.ok ? "accept" : "reject") === prediction : null;
  push("2 · Derivation", <ParseTree root={root} step={deriv.ok ? deriv.steps.length : 0} />, { form: shownTarget, verdict: deriv.ok }, {
    label: "Verdict",
    tag: deriv.ok ? "recap" : "watch out",
    title: deriv.ok ? `${shownTarget} ∈ L(G) in ${deriv.steps.length} steps` : `No derivation of ${shownTarget} found`,
    body: deriv.ok
      ? `The leaves of the parse tree, read left to right, spell ${shownTarget}. ${right === null ? "" : right ? "Your prediction was right." : "Your prediction was off."}`
      : `${deriv.reason === "limit" ? "The search gave up before finding one, so this is inconclusive." : "Every leftmost derivation that could still produce it was tried, and none did."} ${right === null ? "" : right ? "Your prediction was right." : "Your prediction was off."}`,
    changes: [deriv.ok ? "Leaves = your string" : "Not generated"],
  });

  push("3 · Language", rules, {}, {
    label: "Language",
    tag: "try it",
    title: "L(G): what this grammar generates",
    body: "The shortest strings, found by expanding every possible way.",
    stage: (
      <div className="flex flex-wrap gap-1.5">
        {samples.map((w) => (
          <span key={w || "eps"} className="brut-sm bg-[#7fd3a4] px-2 py-0.5 font-mono text-sm font-bold text-ink">
            {w || EPS}
          </span>
        ))}
      </div>
    ),
    changes: [`${samples.length} short strings`],
  });

  push("4 · Regular or not", rules, {}, {
    label: kind === "regular" ? "Regular" : "Context-free",
    tag: "concept",
    title: kind === "regular" ? "This grammar is regular (right-linear)" : "This grammar is context-free",
    body:
      kind === "regular"
        ? "Every production is terminals followed by at most one variable at the end. That's a right-linear grammar, and it generates a regular language: each variable is just a DFA/NFA state."
        : "Some production has a variable in the middle or more than one variable, like xSy. That lets the grammar match things up on both sides, which finite automata can't do in general.",
    keyIdea: "Right-linear grammars = regular languages ⊂ context-free languages.",
    changes: [kind === "regular" ? "A → wB or A → w only" : "Variables in the middle allowed"],
  });

  /* nullable + removing ε */
  push("5 · Nullable", rules, {}, {
    label: "Nullable",
    tag: "concept",
    title: "Which variables can vanish?",
    body: "A variable is nullable if it can derive ε. Find them in rounds: first those with an ε-production, then those whose whole body is nullable variables, until nothing changes.",
    changes: nul.rounds.length ? nul.rounds.map((r, i) => `Round ${i + 1}: ${r.join(", ")}`) : ["No nullable variables"],
  });
  push("6 · Remove ε", <Rules lines={showRules(g, noNull.rules)} title="Without ε-productions" />, {}, {
    label: "Remove ε",
    tag: "try it",
    title: "Remove ε-productions without changing the language",
    body: `For every body, add a copy with each nullable variable dropped (every combination), then delete the ε-productions. ${
      noNull.keepsEmpty ? `${g.start} is nullable, so ε ∈ L(G). To keep it, add a new start S₀ → ${g.start} | ε.` : "ε isn't in L(G), so nothing else is needed."
    }`,
    keyIdea: "Simplifying a grammar (ε, unit and useless productions) is the first step toward Chomsky normal form.",
    changes: showRules(g, noNull.rules).concat(noNull.keepsEmpty ? [`S₀ → ${g.start} | ε`] : []),
  });

  push("Recap", rules, {}, {
    label: "Recap",
    tag: "recap",
    title: "Chapter recap: Grammars",
    body: (
      <ol className="list-decimal space-y-1 pl-5">
        <li>A grammar is (V, T, P, S): variables rewrite until only terminals remain.</li>
        <li>A leftmost derivation always expands the leftmost variable; it matches a parse tree.</li>
        <li>Right-linear grammars give regular languages; others can be context-free.</li>
        <li>Nullable variables are found in rounds; ε-productions can be removed safely.</li>
      </ol>
    ),
    changes: ["Next chapter: Pushdown Automata"],
  });

  const chips = (i) => {
    const m = meta[i];
    return [
      { Icon: BookOpen, label: "Part", value: m.part, highlight: true },
      { Icon: Ruler, label: "Sentential form", value: m.form ?? null },
      { Icon: GitBranch, label: "Steps", value: m.depth === undefined ? null : String(m.depth) },
      { Icon: Flag, label: "In L(G)?", value: m.verdict === undefined ? null : m.verdict ? "yes" : "no", tone: m.verdict === undefined ? undefined : m.verdict ? "good" : "bad" },
    ];
  };

  return {
    lesson: {
      crumb: "COSC 421 / Chapter 3",
      title: "Grammars",
      subtitle: `Derive ${shownTarget} from ${g.start}, then simplify the grammar.`,
      minutes: 13,
      level: "Core",
      legend: [
        { color: "#f2c35e", label: "variable to expand" },
        { color: "#bd9fe0", label: "expanded" },
        { color: "#7fd3a4", label: "terminal" },
      ],
      learn: [
        { text: "Name the parts of a grammar", step: 0 },
        { text: "Write a leftmost derivation", step: starts["2 · Derivation"] + 1 },
        { text: "Read a parse tree", step: starts["3 · Language"] - 1 },
        { text: "Tell regular from context-free grammars", step: starts["4 · Regular or not"] },
        { text: "Find nullable variables and remove ε", step: starts["6 · Remove ε"] },
      ],
      world: (i) => worlds[i],
    },
    steps: steps.map((s, i) => ({ ...s, chips: chips(i) })),
  };
}

function findExpanded(node, step) {
  if (node.expandAt === step) return node.id;
  for (const k of node.kids ?? []) {
    const r = findExpanded(k, step);
    if (r !== null) return r;
  }
  return null;
}

/* ---------- lab ---------- */

export default function GrammarsLab({ program, course, lesson }) {
  const [text, setText] = useState(PRESETS[0].text);
  const [target, setTarget] = useState(PRESETS[0].target);
  const [pred, setPred] = useState({ key: null, value: null });
  const key = `${text}\u0000${target}`;
  const prediction = pred.key === key ? pred.value : null;

  const g = useMemo(() => parseGrammar(text), [text]);
  const analysis = useMemo(() => {
    if (!g.ok) return null;
    const nul = nullable(g);
    return { nul, noNull: removeNull(g, nul.nullable), kind: classify(g), samples: sampleStrings(g) };
  }, [g]);
  const targetOk = !/\s/.test(target) && target.length <= 12;
  const deriv = useMemo(() => (g.ok && targetOk ? leftmostDerivation(g, target) : null), [g, target, targetOk]);
  const built = useMemo(() => (analysis && deriv ? buildChapter({ g, target, deriv, prediction, ...analysis }) : null), [g, target, deriv, analysis, prediction]);
  const reason = !g.ok ? `Fix the grammar first: ${g.error}` : !targetOk ? "Keep the target to 12 symbols with no spaces." : null;
  const root = deriv?.ok ? buildTree(g.start, deriv.steps) : null;

  return (
    <LabShell program={program} course={course} lesson={lesson} built={built} disabledReason={reason} resetKey={key}>
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
        <LabPanel title={prediction && deriv?.ok ? `Parse tree for ${target || EPS}` : "Parse tree"}>
          {prediction && root ? (
            <ParseTree root={root} step={deriv.steps.length} />
          ) : (
            <p className="text-sm text-body">{prediction ? (deriv ? "No derivation, so no parse tree." : "") : "Predict first: the parse tree appears once you've guessed."}</p>
          )}
          {analysis && (
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <div>
                <div className="label-mono font-bold text-ink">Type</div>
                <div className="mt-1 text-sm font-bold text-ink">{analysis.kind === "regular" ? "Regular (right-linear)" : "Context-free"}</div>
              </div>
              <div>
                <div className="label-mono font-bold text-ink">Nullable</div>
                <div className="mt-1 font-mono text-sm font-bold text-ink">{[...analysis.nul.nullable].join(", ") || "none"}</div>
              </div>
              <div className="sm:col-span-2">
                <div className="label-mono font-bold text-ink">Short strings in L(G)</div>
                <div className="mt-1 flex flex-wrap gap-1.5">
                  {analysis.samples.map((w) => (
                    <button key={w || "eps"} onClick={() => setTarget(w)} className="brut-sm brut-press bg-[#7fd3a4] px-2 py-0.5 font-mono text-sm font-bold text-ink">
                      {w || EPS}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}
        </LabPanel>
        <div className="space-y-5">
          <LabPanel title="Your grammar">
            <label className="block text-sm font-semibold text-ink">
              Productions, one variable per line (uppercase = variable, ε or eps = empty)
              <textarea
                value={text}
                onChange={(e) => setText(e.target.value.slice(0, 300))}
                rows={4}
                spellCheck={false}
                className="mt-1 w-full rounded-md border-2 border-ink bg-white px-3 py-2 font-mono outline-none focus:ring-4 focus:ring-accent-bright/30"
              />
            </label>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {PRESETS.map((p) => (
                <button
                  key={p.name}
                  onClick={() => {
                    setText(p.text);
                    setTarget(p.target);
                  }}
                  className={`brut-sm brut-press px-2 py-0.5 text-sm font-bold ${p.text === text ? "bg-ink text-white" : "bg-white text-ink"}`}
                >
                  {p.name}
                </button>
              ))}
            </div>
            <label className="mt-3 block text-sm font-semibold text-ink">
              Target string
              <input
                value={target}
                onChange={(e) => setTarget(e.target.value.slice(0, 13))}
                spellCheck={false}
                className="mt-1 w-full rounded-md border-2 border-ink bg-white px-3 py-2 font-mono text-lg outline-none focus:ring-4 focus:ring-accent-bright/30"
              />
            </label>
            {reason && (
              <p role="alert" className="brut-sm mt-3 bg-[#f4a3a3] px-3 py-2 text-sm font-semibold text-ink">
                {reason}
              </p>
            )}
          </LabPanel>
          <LabPanel title="Predict, then check">
            <Predict value={prediction} onChange={(v) => setPred({ key, value: v })} verdict={deriv ? deriv.ok : null} disabled={!deriv} />
            <p className="mt-3 text-sm text-body">
              {prediction && deriv ? (deriv.ok ? `Derived in ${deriv.steps.length} leftmost steps.` : deriv.reason === "limit" ? "Search limit reached: inconclusive." : "Not in the language.") : "Can the grammar generate the target? Guess first."}
            </p>
          </LabPanel>
        </div>
      </div>
    </LabShell>
  );
}
