"use client";

import { useMemo, useState } from "react";
import { motion } from "framer-motion";
import { ArrowDownToLine, BookOpen, Flag, Layers } from "lucide-react";
import LabShell, { LabPanel, Predict } from "@/components/labs/LabShell";
import { Tape } from "@/components/labs/Automaton";
import { MAX_LEN, palindromeBranches, runAnBn, runParenPda } from "./pda";

const PRESETS = ["(()())", "()()", "", ")(", "(()", "())", "((()))"];
const ACCENT = "#0b6f9e";
const ANBN = ["000111", "00111"];
const PALINDROME = "0110";

/* ---------- visuals ---------- */

function Stack({ items, action, verdict }) {
  return (
    <div className="flex flex-col items-center" aria-label={`Stack, top is ${items.at(-1) ?? "empty"}, ${items.length} items`}>
      <div className="label-mono mb-1 font-bold text-ink">stack</div>
      <div className="flex min-h-[200px] w-24 flex-col-reverse items-stretch gap-1 rounded-b-md border-2 border-t-0 border-ink bg-white p-1.5">
        {items.map((s, i) => {
          const top = i === items.length - 1;
          return (
            <motion.div
              key={`${i}-${s}`}
              initial={{ opacity: 0, y: -14 }}
              animate={{ opacity: 1, y: 0 }}
              className={`relative flex h-7 items-center justify-center rounded border-2 border-ink font-mono font-bold ${
                s === "Z" ? "bg-panel-2 text-muted" : top ? "bg-[var(--cat-security)] text-ink" : "bg-white text-ink"
              }`}
            >
              {s}
              {top && <span className="label-mono absolute -right-12 text-[10px] font-bold text-accent">← top</span>}
            </motion.div>
          );
        })}
      </div>
      <div className="mt-2 h-5 text-sm font-bold">
        {action === "push" && <span className="text-accent">pushed</span>}
        {action === "pop" && <span className="text-good">popped</span>}
        {action === "stuck" && <span className="text-bad">no rule applies</span>}
        {verdict !== undefined && !action && <span className={verdict ? "text-good" : "text-bad"}>{verdict ? "only Z left" : "not empty"}</span>}
      </div>
    </div>
  );
}

function PdaWorld({ input, consumed, stack, action, rule, verdict, state = "q", label = "input tape" }) {
  return (
    <div className="flex flex-wrap items-start justify-center gap-8 py-3">
      <div className="min-w-0 flex-1 space-y-4">
        <div>
          <div className="label-mono mb-1 font-bold text-ink">{label}</div>
          <Tape input={input} consumed={consumed} />
        </div>
        <div className="flex items-center gap-3">
          <span
            className="flex h-12 w-12 items-center justify-center rounded-full border-[3px] border-ink font-mono font-black text-white"
            style={{ background: verdict === undefined ? ACCENT : verdict ? "#198754" : "#dc3545" }}
          >
            {state}
          </span>
          <div className="text-sm text-body">
            <div className="font-bold text-ink">control state: {state}</div>
            {rule && <code className="font-mono text-sm text-ink">{rule}</code>}
          </div>
        </div>
      </div>
      <Stack items={stack} action={action} verdict={verdict} />
    </div>
  );
}

function RulesCard() {
  return (
    <div className="grid gap-2 font-mono text-sm sm:grid-cols-3">
      {[
        ["δ(q, (, Z) = (q, XZ)", "( on an empty stack: push X"],
        ["δ(q, (, X) = (q, XX)", "( on top of X: push X"],
        ["δ(q, ), X) = (q, ε)", ") with X on top: pop it"],
      ].map(([r, d]) => (
        <div key={r} className="brut-sm bg-white p-2">
          <div className="font-bold text-ink">{r}</div>
          <div className="mt-1 font-sans text-xs text-body">{d}</div>
        </div>
      ))}
    </div>
  );
}

function Derivation() {
  const lines = ["S", "(S)S", "((S)S)S", "(()S)S", "(())S", "(())(S)S", "(())()S", "(())()"];
  return (
    <div className="space-y-1 font-mono text-sm">
      <div className="font-bold text-ink">S → (S)S | ε</div>
      {lines.map((l, i) => (
        <div key={l} className="text-ink">
          {i ? "⇒ " : "   "}
          {l}
        </div>
      ))}
    </div>
  );
}

function Branches({ input }) {
  const bs = palindromeBranches(input);
  return (
    <div className="space-y-1.5 font-mono text-sm">
      {bs.map((b) => (
        <div key={b.mid} className={`brut-sm flex flex-wrap items-center gap-3 px-2 py-1 ${b.accepted ? "bg-[#7fd3a4]" : "bg-white"}`}>
          <span className="w-24 text-xs font-bold text-ink">guess mid = {b.mid}</span>
          <span>
            <span className="text-accent">{b.firstHalf || "ε"}</span> | <span className="text-purple">{b.secondHalf || "ε"}</span>
          </span>
          <span className="ml-auto text-xs font-bold text-ink">
            {b.accepted ? "accepts" : b.failAt >= 0 ? `dies at position ${b.failAt}` : `${b.leftover} left on stack`}
          </span>
        </div>
      ))}
    </div>
  );
}

/* ---------- lesson ---------- */

function buildChapter(input, run, prediction) {
  const shown = input === "" ? "ε" : input;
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
  const blank = <PdaWorld input={input} consumed={0} stack={["Z"]} />;

  /* Part 1: grammar → stack */
  push("1 · Grammar", blank, { stack: ["Z"] }, {
    label: "The problem",
    tag: "problem",
    title: "Balanced brackets need unbounded memory",
    body: (
      <p>
        Every <code>(</code> needs a later <code>)</code>. To check that, a machine must remember how many brackets are still open, and nesting
        can go arbitrarily deep. A finite automaton can't do that, so we add a stack.
      </p>
    ),
    keyIdea: "PDAs recognise exactly the context-free languages, the ones grammars generate.",
    changes: [`Your input: ${shown}`],
  });
  push("1 · Grammar", blank, { stack: ["Z"] }, {
    label: "Grammar",
    tag: "concept",
    title: "The grammar S → (S)S | ε",
    body: "This context-free grammar generates every balanced string. A derivation keeps replacing S. Each ( is promised a ) later, and a stack is exactly the memory that keeps such promises.",
    changes: ["Terminal symbols: ( and )", "Variable: S", "Start symbol: S"],
    stage: <Derivation />,
  });

  /* Part 2: definition */
  push("2 · PDA", blank, { stack: ["Z"] }, {
    label: "δ rules",
    tag: "concept",
    title: "A PDA move reads input, looks at the stack top, and replaces it",
    body: (
      <p>
        <code>δ(q, a, X) = (p, γ)</code> means: in state q, reading a, with X on top, go to p and replace X with the string γ. Pushing writes
        more symbols; <code>γ = ε</code> pops. Z marks the bottom so we can tell when nothing is open.
      </p>
    ),
    changes: ["Push X for each (", "Pop X for each )"],
    stage: <RulesCard />,
  });

  /* Part 3: your input */
  push("3 · Your input", blank, { stack: ["Z"], read: 0 }, {
    label: "Start",
    tag: "try it",
    title: "Start: state q, stack holds only Z",
    body: prediction ? `Your input is ${shown}. You predicted “${prediction}”.` : `Your input is ${shown}. Predict accept or reject in the lab above.`,
    changes: ["Stack (bottom → top): Z"],
  });
  run.moves.forEach((m, k) => {
    push("3 · Your input", <PdaWorld input={input} consumed={k + 1} stack={m.after} action={m.action} rule={m.rule} />, { stack: m.after, read: k + 1 }, {
      label: `Read ${m.symbol}`,
      tag: m.action === "stuck" ? "watch out" : "try it",
      title: m.action === "push" ? "Read “(”: push X" : m.action === "pop" ? "Read “)”: pop X" : "Read “)”: nothing to pop",
      body:
        m.action === "stuck"
          ? "The top is Z: there's no open bracket for this ) to close. No rule applies, so this run rejects right here."
          : m.action === "push"
            ? "An open bracket: remember it with an X."
            : "A close bracket with X on top: they match, so pop.",
      changes: [m.rule, `Stack: ${m.after.join(" ")}`],
    });
  });
  const endStack = run.moves.at(-1)?.after ?? ["Z"];
  const right = prediction ? (run.accepted ? "accept" : "reject") === prediction : null;
  push("3 · Your input", <PdaWorld input={input} consumed={input.length} stack={endStack} verdict={run.accepted} />, { stack: endStack, read: input.length, verdict: run.accepted }, {
    label: "Verdict",
    tag: run.accepted ? "recap" : "watch out",
    title: run.accepted ? "Accepted" : "Rejected",
    body: (
      <>
        <p>{run.reason}</p>
        {right !== null && <p>{right ? "Your prediction was right." : "Your prediction was off: step back to find the turn."}</p>}
      </>
    ),
    changes: [run.accepted ? "Stack is back to Z" : "Stack or input says no"],
  });

  /* Part 4: 0ⁿ1ⁿ */
  ANBN.forEach((w) => {
    const r = runAnBn(w);
    const last = r.moves.at(-1);
    push("4 · 0ⁿ1ⁿ", <PdaWorld input={w} consumed={w.length} stack={last?.after ?? ["Z"]} state={last?.state ?? "q0"} verdict={r.accepted} label={`input: ${w}`} />, { stack: last?.after ?? ["Z"], verdict: r.accepted }, {
      label: `0ⁿ1ⁿ: ${w}`,
      tag: "concept",
      title: `{0ⁿ1ⁿ} on ${w}: ${r.accepted ? "accepted" : "rejected"}`,
      body: "Two states now: q0 pushes an X for every 0. The first 1 moves to q1, which pops an X per 1. A 0 in q1 has no rule. Accept when the stack is back to Z.",
      changes: [r.reason, `Moves: ${r.moves.map((m) => m.action).join(", ")}`],
      keyIdea: "Same idea as brackets: the stack counts, and the state remembers which half we're in.",
    });
  });

  /* Part 5: nondeterminism */
  push("5 · Guessing", <PdaWorld input={PALINDROME} consumed={2} stack={["Z", "0", "1"]} label={`input: ${PALINDROME}`} />, { stack: ["Z", "0", "1"] }, {
    label: "Palindromes",
    tag: "concept",
    title: `Even palindromes: the PDA guesses the middle of ${PALINDROME}`,
    body: "To accept wwᴿ, push the first half and pop while matching the second half. But where is the middle? A nondeterministic PDA tries every split at once; it accepts if any branch does.",
    keyIdea: "Some context-free languages need nondeterminism: no deterministic PDA accepts all even palindromes.",
    changes: ["Each branch = one guess for the middle", "Accept if any branch accepts"],
    stage: <Branches input={PALINDROME} />,
  });

  /* Part 6: acceptance */
  push("6 · Acceptance", <PdaWorld input={input} consumed={input.length} stack={endStack} verdict={run.accepted} />, { stack: endStack, verdict: run.accepted }, {
    label: "Acceptance",
    tag: "concept",
    title: "Two ways a PDA can accept",
    body: (
      <>
        <p>
          <strong>By final state:</strong> the whole input is read and some branch is in an accepting state. <strong>By empty stack:</strong> the
          whole input is read and the stack is empty.
        </p>
        <p>They're equally powerful: you can convert either kind into the other. Our bracket PDA accepts when only Z remains.</p>
      </>
    ),
    changes: ["Input must be fully consumed", "Final state ⇔ empty stack (same power)"],
  });

  /* Part 7: not regular */
  push("7 · Not regular", blank, { stack: ["Z"] }, {
    label: "Not regular",
    tag: "watch out",
    title: "Why no DFA can do this",
    body: (
      <p>
        Suppose a DFA with k states accepted balanced brackets. Feed it k+1 open brackets: by the pigeonhole principle, two different depths i ≠ j
        end in the same state. Then <code>(ⁱ)ⁱ</code> and <code>(ʲ)ⁱ</code> would get the same verdict, but only one is balanced. That's the
        pumping-lemma idea.
      </p>
    ),
    keyIdea: "Bounded nesting is regular; unbounded nesting is not.",
    changes: ["Finite states = bounded counter", "Stack = unbounded counter"],
  });

  push("Recap", blank, { stack: ["Z"] }, {
    label: "Recap",
    tag: "recap",
    title: "Chapter recap: Pushdown Automata",
    body: (
      <ol className="list-decimal space-y-1 pl-5">
        <li>A PDA is a finite-state machine with a stack.</li>
        <li>δ(q, a, X) = (p, γ): read, check the top, replace it.</li>
        <li>Brackets and 0ⁿ1ⁿ need a stack to count without limit.</li>
        <li>Nondeterminism lets a PDA guess, e.g. the middle of a palindrome.</li>
        <li>Accept by final state or empty stack, after consuming all input.</li>
      </ol>
    ),
    changes: ["Next chapter: Turing Machines"],
  });

  const chips = (i) => {
    const m = meta[i];
    return [
      { Icon: BookOpen, label: "Part", value: m.part, highlight: true },
      { Icon: Layers, label: "Stack top", value: m.stack?.at(-1) ?? null },
      { Icon: ArrowDownToLine, label: "Depth", value: m.stack ? String(m.stack.length - 1) : null },
      { Icon: Flag, label: "Verdict", value: m.verdict === undefined ? null : m.verdict ? "accept" : "reject", tone: m.verdict === undefined ? undefined : m.verdict ? "good" : "bad" },
    ];
  };

  return {
    lesson: {
      crumb: "COSC 421 / Chapter 4",
      title: "Pushdown Automata",
      subtitle: `Grammars, stacks and guessing, starting with ${shown}.`,
      minutes: 14,
      level: "Core",
      legend: [
        { color: ACCENT, label: "push / active" },
        { color: "#198754", label: "accept" },
        { color: "#dc3545", label: "stuck / reject" },
      ],
      learn: [
        { text: "Connect a grammar to a stack", step: starts["1 · Grammar"] + 1 },
        { text: "Read and apply δ rules", step: starts["2 · PDA"] },
        { text: "Trace a PDA on your input", step: starts["3 · Your input"] },
        { text: "Use nondeterminism for palindromes", step: starts["5 · Guessing"] },
        { text: "Explain why it isn't regular", step: starts["7 · Not regular"] },
      ],
      world: (i) => worlds[i],
    },
    steps: steps.map((s, i) => ({ ...s, chips: chips(i) })),
  };
}

/* ---------- lab ---------- */

export default function PushdownAutomataLab({ program, course, lesson }) {
  const [input, setInput] = useState("(()())");
  const [pred, setPred] = useState({ input: null, value: null });
  const prediction = pred.input === input ? pred.value : null;
  const run = useMemo(() => runParenPda(input), [input]);
  const built = useMemo(() => (run.ok ? buildChapter(input, run, prediction) : null), [input, run, prediction]);
  const finalStack = run.ok ? (run.moves.at(-1)?.after ?? ["Z"]) : ["Z"];

  return (
    <LabShell program={program} course={course} lesson={lesson} built={built} disabledReason={run.ok ? null : `Fix the input first: ${run.error}`} resetKey={input}>
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
        <LabPanel title="PDA: balanced parentheses">
          {prediction && run.ok ? <PdaWorld input={input} consumed={input.length} stack={finalStack} verdict={run.accepted} /> : <PdaWorld input={input} consumed={0} stack={["Z"]} />}
          <RulesCard />
        </LabPanel>
        <div className="space-y-5">
          <LabPanel title="Your input">
            <label htmlFor="pda-input" className="text-sm text-body">
              Only ( and ), up to {MAX_LEN} symbols. Empty means ε.
            </label>
            <input
              id="pda-input"
              value={input}
              onChange={(e) => setInput(e.target.value.slice(0, MAX_LEN + 1))}
              spellCheck={false}
              autoComplete="off"
              className="mt-2 w-full rounded-md border-2 border-ink bg-white px-3 py-2 font-mono text-lg text-ink outline-none focus:ring-4 focus:ring-accent-bright/30"
            />
            <div className="mt-3 flex flex-wrap gap-1.5">
              {PRESETS.map((p) => (
                <button key={p || "eps"} onClick={() => setInput(p)} className={`brut-sm brut-press px-2 py-0.5 font-mono text-sm font-bold ${p === input ? "bg-ink text-white" : "bg-white text-ink"}`}>
                  {p || "ε"}
                </button>
              ))}
            </div>
            {!run.ok && (
              <p role="alert" className="brut-sm mt-3 bg-[#f4a3a3] px-3 py-2 text-sm font-semibold text-ink">
                {run.error}
              </p>
            )}
          </LabPanel>
          <LabPanel title="Predict, then check">
            <Predict value={prediction} onChange={(v) => setPred({ input, value: v })} verdict={run.ok ? run.accepted : null} disabled={!run.ok} />
            <p className="mt-3 text-sm text-body">{prediction && run.ok ? run.reason : "Guess first. The machine shows its final stack once you've picked."}</p>
          </LabPanel>
        </div>
      </div>
    </LabShell>
  );
}
