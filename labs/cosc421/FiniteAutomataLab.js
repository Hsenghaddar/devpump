"use client";

import { useMemo, useState } from "react";
import { BookOpen, Check, CircleDot, Flag, Footprints, X } from "lucide-react";
import LabShell, { LabPanel, Predict } from "@/components/labs/LabShell";
import Automaton, { DeltaTable, Tape } from "@/components/labs/Automaton";
import { ENDS_IN_01, runDfa } from "./dfa";
import { NFA_ENDS_IN_01, minimize, runNfa, subsetConstruction } from "./nfa";

const DFA = ENDS_IN_01;
const NFA = NFA_ENDS_IN_01;
const MAX = 12;
const PRESETS = ["101", "01", "010", "1", "", "1101", "2"];
const EXAMPLES = ["01", "101", "1101", "0001", "010", "10", "1", ""];

const DFA_LAYOUT = { viewBox: "0 0 580 230", pos: { q0: [110, 130], q1: [290, 130], q2: [470, 130] }, bends: { "q2>q0": -60, "q2>q1": -22, "q1>q2": -22 } };
const NFA_LAYOUT = { viewBox: "0 0 600 200", pos: { s: [70, 130], p0: [210, 130], p1: [360, 130], p2: [510, 130] }, bends: { "s>p0": 0, "p0>p1": 0, "p1>p2": 0 } };

// Subset construction result is fixed for this NFA; compute once.
const SUBSET = subsetConstruction(NFA);
const SUBSET_MACHINE = {
  states: SUBSET.states.map((s) => s.name),
  alphabet: SUBSET.alphabet,
  start: SUBSET.start,
  accept: SUBSET.states.filter((s) => s.accepting).map((s) => s.name),
  delta: SUBSET.delta,
};
const SUBSET_LAYOUT = {
  viewBox: "0 0 600 300",
  pos: { A: [90, 150], B: [300, 80], C: [300, 240], D: [510, 150] },
  sub: Object.fromEntries(SUBSET.states.map((s) => [s.name, `{${s.set.join(",")}}`])),
  bends: { "B>D": 18, "D>B": 18, "A>B": 14, "A>C": -14, "C>B": 20, "D>C": 14 },
};
const MIN = minimize({ ...SUBSET, states: SUBSET.states });

const setText = (set) => `{${set.join(", ")}}`;

/* ---------- lesson ---------- */

function buildChapter(input, dfaRun, nfaRun, prediction) {
  const n = input.length;
  const shown = input === "" ? "ε" : input;
  const steps = [];
  const worlds = [];
  const meta = []; // per-step chip data
  const sectionStart = {};
  const push = (part, world, chip, step) => {
    if (sectionStart[part] === undefined) sectionStart[part] = steps.length;
    steps.push(step);
    worlds.push(world);
    meta.push({ part, ...chip });
  };

  /* Part 1: DFA */
  push("1 · DFA", <Automaton machine={DFA} layout={DFA_LAYOUT} />, {}, {
    label: "Why automata",
    tag: "problem",
    title: "A machine with a tiny, fixed memory",
    body: (
      <>
        <p>
          A finite automaton reads a string one symbol at a time and, at the end, says <strong>accept</strong> or{" "}
          <strong>reject</strong>. Its only memory is which state it's in, and it has a fixed number of states.
        </p>
        <p>This whole chapter uses one language: binary strings that end in 01. We'll build it three ways and watch them agree.</p>
      </>
    ),
    keyIdea: "Finite automata recognise exactly the regular languages.",
    changes: ["Language L = binary strings ending in 01", `Your input: ${shown}`],
  });

  push("1 · DFA", <Automaton machine={DFA} layout={DFA_LAYOUT} />, {}, {
    label: "5-tuple",
    tag: "concept",
    title: "A DFA is (Q, Σ, δ, q0, F)",
    body: (
      <p>
        States <code>Q = {"{q0, q1, q2}"}</code>, alphabet <code>Σ = {"{0, 1}"}</code>, transition function <code>δ</code>, start
        state <code>q0</code>, accepting states <code>F = {"{q2}"}</code>. Deterministic means δ gives <em>exactly one</em> next state for
        every (state, symbol) pair.
      </p>
    ),
    keyIdea: "Every cell of a DFA's transition table holds exactly one state.",
    changes: ["Q, Σ, δ, q0, F"],
    stage: <DeltaTable machine={DFA} />,
  });

  push("1 · DFA", <Automaton machine={DFA} layout={DFA_LAYOUT} active={[DFA.start]} />, { states: DFA.start, read: 0 }, {
    label: "Start",
    tag: "try it",
    title: `Before reading anything: state ${DFA.start}`,
    body: prediction ? `Your input is ${shown}. You predicted “${prediction}”.` : `Your input is ${shown}. Make a prediction in the lab above first.`,
    changes: [`Current state: ${DFA.start}`],
    stage: <Tape input={input} consumed={0} />,
  });

  dfaRun.moves.forEach((m, k) => {
    push(
      "1 · DFA",
      <Automaton machine={DFA} layout={DFA_LAYOUT} active={[m.to]} edges={[m]} />,
      { states: m.to, read: k + 1 },
      {
        label: `Read ${m.symbol}`,
        tag: "try it",
        title: `Read “${m.symbol}”: ${m.from} → ${m.to}`,
        body: (
          <p>
            Row <code>{m.from}</code>, column <code>{m.symbol}</code> says <code>{m.to}</code>. In words, {m.to} means “{DFA.meaning[m.to]}”.
          </p>
        ),
        changes: [`δ(${m.from}, ${m.symbol}) = ${m.to}`, `Left to read: ${input.slice(k + 1) || "ε"}`],
        stage: (
          <div className="space-y-4">
            <Tape input={input} consumed={k + 1} />
            <DeltaTable machine={DFA} cell={m} />
          </div>
        ),
      }
    );
  });

  const right = prediction ? (dfaRun.accepted ? "accept" : "reject") === prediction : null;
  push("1 · DFA", <Automaton machine={DFA} layout={DFA_LAYOUT} active={[dfaRun.final]} verdict={dfaRun.accepted} />, { states: dfaRun.final, read: n, verdict: dfaRun.accepted }, {
    label: "Verdict",
    tag: dfaRun.accepted ? "recap" : "watch out",
    title: `Ended in ${dfaRun.final}: ${dfaRun.accepted ? "accepted" : "rejected"}`,
    body: (
      <>
        <p>
          The verdict comes only after the <em>last</em> symbol. {dfaRun.final} {dfaRun.accepted ? "is" : "is not"} in F.
          {input === "" && " With ε the machine never moves, so it stays in q0, which isn't accepting."}
        </p>
        {right !== null && <p>{right ? "Your prediction was right." : "Your prediction was off: step back and see where it turned."}</p>}
      </>
    ),
    changes: [`Final state ${dfaRun.final} ${dfaRun.accepted ? "∈" : "∉"} F`],
  });

  /* Part 2: the language */
  push("2 · Language", <Automaton machine={DFA} layout={{ ...DFA_LAYOUT, sub: { q0: "no 0 yet", q1: "…0", q2: "…01" } }} />, {}, {
    label: "Language",
    tag: "concept",
    title: "L(M): every string the machine accepts",
    body: (
      <p>
        The language of a DFA is the set of all strings it accepts. Reading each state as a fact about what was just seen proves
        what L(M) is: q1 = “last symbol was 0”, q2 = “last two were 01”. So L(M) = strings ending in 01.
      </p>
    ),
    keyIdea: "Name what each state remembers. That is how you prove a DFA is correct, not just test it.",
    changes: ["q0: no useful suffix", "q1: ends in 0", "q2: ends in 01"],
    stage: (
      <div className="flex flex-wrap gap-2">
        {EXAMPLES.map((w) => {
          const r = runDfa(DFA, w);
          return (
            <span key={w || "eps"} className={`brut-sm px-2 py-1 font-mono text-sm font-bold ${r.accepted ? "bg-[#7fd3a4]" : "bg-white"} text-ink`}>
              {w || "ε"} {r.accepted ? <Check size={13} className="inline" /> : <X size={13} className="inline" />}
            </span>
          );
        })}
      </div>
    ),
  });

  /* Part 3: NFA */
  push("3 · NFA", <Automaton machine={NFA} layout={NFA_LAYOUT} />, {}, {
    label: "NFA",
    tag: "concept",
    title: "An NFA is allowed to guess",
    body: (
      <>
        <p>
          In an NFA, δ returns a <em>set</em> of states. From p0 on a 0 it can stay in p0 <em>or</em> jump to p1, betting that this 0 starts
          the final “01”. It accepts if <em>any</em> choice ends in an accepting state.
        </p>
        <p>This NFA is much easier to design: it just says “loop, then see 0 then 1 at the end”.</p>
      </>
    ),
    keyIdea: "Instead of guessing, simulate every choice at once by tracking the set of active states.",
    changes: ["δ(p0, 0) = {p0, p1}", "p1 has no move on 0: that branch dies"],
    stage: <DeltaTable machine={{ ...NFA, alphabet: ["", ...NFA.alphabet] }} title="δ returns a set (ε column first)" />,
  });

  push("3 · NFA", <Automaton machine={NFA} layout={NFA_LAYOUT} active={nfaRun.start} edges={[{ from: "s", to: "p0" }]} />, { states: setText(nfaRun.start), read: 0 }, {
    label: "ε-closure",
    tag: "concept",
    title: "ε-moves are free: start in ε-closure(s)",
    body: (
      <p>
        An ε-transition can be taken without reading anything. So before the first symbol, the active set is everything reachable from
        s by ε-moves: <code>ε-closure(s) = {setText(nfaRun.start)}</code>. We take the closure again after every move.
      </p>
    ),
    keyIdea: "ε-closure(S) = S plus every state reachable from S using only ε-moves.",
    changes: [`Active: ${setText(nfaRun.start)}`],
    stage: <Tape input={input} consumed={0} />,
  });

  nfaRun.moves.forEach((m, k) => {
    const used = m.from.flatMap((q) => [].concat(NFA.delta[q]?.[m.symbol] ?? []).map((to) => ({ from: q, to })));
    push("3 · NFA", <Automaton machine={NFA} layout={NFA_LAYOUT} active={m.to} edges={used} />, { states: setText(m.to), read: k + 1 }, {
      label: `Set ${m.symbol}`,
      tag: "try it",
      title: `Read “${m.symbol}”: ${setText(m.from)} → ${setText(m.to)}`,
      body: (
        <p>
          Every active state moves on {m.symbol} at once: <code>move = {setText(m.moved)}</code>, then take the ε-closure:{" "}
          <code>{setText(m.to)}</code>. {m.to.length === 0 && "Every branch died."}
        </p>
      ),
      changes: [`move(${setText(m.from)}, ${m.symbol}) = ${setText(m.moved)}`, `ε-closure → ${setText(m.to)}`],
      stage: <Tape input={input} consumed={k + 1} />,
    });
  });

  push("3 · NFA", <Automaton machine={NFA} layout={NFA_LAYOUT} active={nfaRun.final} verdict={nfaRun.accepted} />, { states: setText(nfaRun.final), read: n, verdict: nfaRun.accepted }, {
    label: "NFA verdict",
    tag: "recap",
    title: `Final set ${setText(nfaRun.final)}: ${nfaRun.accepted ? "accepted" : "rejected"}`,
    body: `The NFA accepts if the final set contains an accepting state. ${nfaRun.accepted === dfaRun.accepted ? "Same verdict as the DFA, as it should be." : ""}`,
    changes: [nfaRun.accepted ? "p2 is in the final set" : "p2 is not in the final set", "DFA and NFA agree"],
  });

  /* Part 4: subset construction */
  SUBSET.states.forEach((st, k) => {
    const rows = SUBSET.rows.filter((r) => r.from === st.name);
    const shownStates = SUBSET.states.slice(0, Math.max(k + 1, ...rows.map((r) => SUBSET.states.findIndex((s) => s.name === r.to) + 1))).map((s) => s.name);
    push(
      "4 · Subset",
      <Automaton machine={SUBSET_MACHINE} layout={SUBSET_LAYOUT} active={[st.name]} show={shownStates} edges={rows.map((r) => ({ from: r.from, to: r.to }))} />,
      { states: `${st.name} = ${setText(st.set)}` },
      {
        label: `State ${st.name}`,
        tag: k === 0 ? "concept" : "try it",
        title: k === 0 ? `Subset construction: start with ${st.name} = ε-closure(s)` : `Expand ${st.name} = ${setText(st.set)}`,
        body:
          k === 0 ? (
            <p>
              The active sets you just traced <em>are</em> DFA states. Make each reachable set one state of a new DFA. Start with{" "}
              <code>{setText(st.set)}</code>, call it {st.name}, and for each symbol compute ε-closure(move(…)).
            </p>
          ) : (
            <p>
              Same recipe for {st.name}. A set we haven't seen before becomes a new state; a set we have seen just gets an arrow.
            </p>
          ),
        changes: rows.map((r) => `${r.from} on ${r.symbol} → ${setText(r.toSet)} = ${r.to}${r.isNew ? " (new)" : ""}`),
        keyIdea: k === SUBSET.states.length - 1 ? "No new sets appear, so the DFA is complete. A set containing p2 is accepting." : undefined,
      }
    );
  });

  /* Part 5: minimization */
  const blockText = (blocks) => blocks.map((b) => `{${b.join(",")}}`).join("  ");
  push("5 · Minimize", <Automaton machine={SUBSET_MACHINE} layout={SUBSET_LAYOUT} active={MIN.rounds[0][0]} />, { states: blockText(MIN.rounds[0]) }, {
    label: "Split F",
    tag: "concept",
    title: "Minimization: split accepting from non-accepting",
    body: "Start by assuming only two groups of states can be told apart: accepting and non-accepting. Then keep splitting any group whose members disagree.",
    changes: [`Round 0: ${blockText(MIN.rounds[0])}`],
  });
  MIN.rounds.slice(1).forEach((round, r) => {
    push("5 · Minimize", <Automaton machine={SUBSET_MACHINE} layout={SUBSET_LAYOUT} active={round.find((b) => b.length === 1 && !MIN.rounds[r].some((o) => o.length === 1 && o[0] === b[0])) ?? []} />, { states: blockText(round) }, {
      label: `Round ${r + 1}`,
      tag: "try it",
      title: `Round ${r + 1}: ${blockText(round)}`,
      body: "Two states stay together only if, for every symbol, they go to the same group. B goes to the accepting group on 1 while A and C don't, so B splits off.",
      changes: [`Round ${r + 1}: ${blockText(round)}`, "Next round changes nothing: done"],
    });
  });
  const merged = MIN.blocks.find((b) => b.length > 1) ?? [];
  push("5 · Minimize", <Automaton machine={DFA} layout={DFA_LAYOUT} active={DFA.states} verdict />, { states: `${MIN.blocks.length} states` }, {
    label: "Full circle",
    tag: "recap",
    title: `Merge ${merged.join(" and ")}: it's our 3-state DFA`,
    body: `${merged.join(" and ")} behave identically, so merge them. The minimized machine has ${MIN.blocks.length} states, and it's exactly the DFA from Part 1. NFA → subset construction → minimization gave back the hand-made DFA.`,
    keyIdea: "Every NFA has an equivalent DFA, and every DFA has a unique smallest version.",
    changes: [`{${merged.join(",")}} → q0`, "{B} → q1", "{D} → q2"],
  });

  push("Recap", <Automaton machine={DFA} layout={DFA_LAYOUT} />, {}, {
    label: "Recap",
    tag: "recap",
    title: "Chapter recap: Finite Automata",
    body: (
      <ol className="list-decimal space-y-1 pl-5">
        <li>A DFA is (Q, Σ, δ, q0, F); trace it one symbol at a time and decide at the end.</li>
        <li>Prove a DFA by naming what each state remembers.</li>
        <li>An NFA can branch and use ε-moves; simulate it with sets of states.</li>
        <li>Subset construction turns those sets into DFA states.</li>
        <li>Minimization merges states no input can tell apart.</li>
      </ol>
    ),
    changes: ["Next chapter: Regular Expressions"],
  });

  const chips = (i) => {
    const m = meta[i];
    return [
      { Icon: BookOpen, label: "Part", value: m.part, highlight: true },
      { Icon: CircleDot, label: "State(s)", value: m.states ?? null },
      { Icon: Footprints, label: "Read", value: m.read === undefined ? null : `${m.read} / ${n}` },
      { Icon: Flag, label: "Verdict", value: m.verdict === undefined ? null : m.verdict ? "accept" : "reject", tone: m.verdict === undefined ? undefined : m.verdict ? "good" : "bad" },
    ];
  };

  return {
    lesson: {
      crumb: "COSC 421 / Chapter 1",
      title: "Finite Automata",
      subtitle: `DFA, NFA, subset construction and minimization, all on ${shown}.`,
      minutes: 15,
      level: "Core",
      legend: [
        { color: "#0b6f9e", label: "active / transition used" },
        { color: "#198754", label: "accepted" },
        { color: "#dc3545", label: "rejected" },
      ],
      learn: [
        { text: "Define and trace a DFA", step: sectionStart["1 · DFA"] + 2 },
        { text: "Describe the language a DFA accepts", step: sectionStart["2 · Language"] },
        { text: "Simulate an NFA with ε-closure", step: sectionStart["3 · NFA"] + 1 },
        { text: "Convert an NFA to a DFA", step: sectionStart["4 · Subset"] },
        { text: "Minimize a DFA", step: sectionStart["5 · Minimize"] },
      ],
      world: (i) => worlds[i],
    },
    steps: steps.map((s, i) => ({ ...s, chips: chips(i) })),
  };
}

/* ---------- lab ---------- */

export default function FiniteAutomataLab({ program, course, lesson }) {
  const [input, setInput] = useState("101");
  const [pred, setPred] = useState({ input: null, value: null });
  const prediction = pred.input === input ? pred.value : null;
  const dfaRun = useMemo(() => runDfa(DFA, input), [input]);
  const nfaRun = useMemo(() => runNfa(NFA, input), [input]);
  const built = useMemo(() => (dfaRun.ok ? buildChapter(input, dfaRun, nfaRun, prediction) : null), [input, dfaRun, nfaRun, prediction]);
  const revealed = prediction && dfaRun.ok;

  return (
    <LabShell program={program} course={course} lesson={lesson} built={built} disabledReason={dfaRun.ok ? null : `Fix the input first: ${dfaRun.error}`} resetKey={input}>
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
        <div className="space-y-5">
          <LabPanel title="DFA: binary strings ending in 01">
            <Automaton machine={DFA} layout={DFA_LAYOUT} active={[revealed ? dfaRun.final : DFA.start]} verdict={revealed ? dfaRun.accepted : undefined} />
          </LabPanel>
          <LabPanel title="Same language as an ε-NFA">
            <Automaton machine={NFA} layout={NFA_LAYOUT} active={revealed ? nfaRun.final : nfaRun.ok ? nfaRun.start : []} verdict={revealed ? nfaRun.accepted : undefined} />
          </LabPanel>
        </div>
        <div className="space-y-5">
          <LabPanel title="Your input">
            <label htmlFor="fa-input" className="text-sm text-body">
              A string over {"{0, 1}"}, up to {MAX} symbols. Leave it empty to test ε.
            </label>
            <input
              id="fa-input"
              value={input}
              onChange={(e) => setInput(e.target.value.slice(0, MAX))}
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
            <div className="mt-4">
              <Tape input={input} badIndex={dfaRun.ok ? -1 : dfaRun.index} />
            </div>
            {!dfaRun.ok && (
              <p role="alert" className="brut-sm mt-3 bg-[#f4a3a3] px-3 py-2 text-sm font-semibold text-ink">
                {dfaRun.error}
              </p>
            )}
          </LabPanel>
          <LabPanel title="Predict, then check">
            <Predict value={prediction} onChange={(v) => setPred({ input, value: v })} verdict={dfaRun.ok ? dfaRun.accepted : null} disabled={!dfaRun.ok} />
            <p className="mt-3 text-sm text-body">
              {revealed
                ? `DFA ends in ${dfaRun.final}; NFA ends with ${setText(nfaRun.final)}. Start Form check for the whole chapter.`
                : "Guess first. Both diagrams show their final state once you've picked."}
            </p>
          </LabPanel>
        </div>
      </div>
    </LabShell>
  );
}
