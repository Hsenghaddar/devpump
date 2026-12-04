"use client";

import { useMemo, useState } from "react";
import { motion } from "framer-motion";
import { BookOpen, CircleDot, Flag, Footprints } from "lucide-react";
import LabShell, { LabPanel, Predict } from "@/components/labs/LabShell";
import { BLANK, MACHINES, runTm, tapeText } from "./turing";

const MAX_SHOWN_MOVES = 40;
const PRESETS = { anbn: ["0011", "01", "", "001", "0101", "10"], increment: ["1011", "111", "0", ""] };
const HOT = "#0b6f9e";

/* ---------- visuals ---------- */

function TapeView({ tape, head, state, verdict, rule }) {
  const idx = Object.keys(tape).map(Number);
  const lo = Math.min(head - 1, ...(idx.length ? idx : [0]), 0) - 1;
  const hi = Math.max(head + 1, ...(idx.length ? idx : [0])) + 1;
  const cells = [];
  for (let i = lo; i <= hi; i++) cells.push(i);
  return (
    <div className="space-y-4 py-3">
      <div className="flex flex-wrap items-end justify-center gap-1" aria-label={`Tape, head at cell ${head}, state ${state}`}>
        {cells.map((i) => {
          const sym = tape[i] ?? BLANK;
          const here = i === head;
          return (
            <div key={i} className="flex flex-col items-center">
              <span className={`text-xs font-bold ${here ? "text-accent" : "text-transparent"}`} aria-hidden>
                ▼
              </span>
              <motion.span
                layout
                className={`flex h-11 w-10 items-center justify-center rounded border-2 border-ink font-mono text-lg font-bold ${
                  here ? "bg-[var(--cat-security)] text-ink" : sym === BLANK ? "bg-panel-2 text-muted" : sym === "X" || sym === "Y" ? "bg-[var(--cat-text)] text-ink" : "bg-white text-ink"
                }`}
              >
                {sym === BLANK ? "␣" : sym}
              </motion.span>
              <span className="mt-0.5 font-mono text-[10px] text-muted">{i}</span>
            </div>
          );
        })}
      </div>
      <div className="flex flex-wrap items-center justify-center gap-3">
        <span
          className="flex h-12 min-w-12 items-center justify-center rounded-full border-[3px] border-ink px-2 font-mono font-black text-white"
          style={{ background: verdict === undefined ? HOT : verdict ? "#198754" : "#dc3545" }}
        >
          {state}
        </span>
        {rule && <code className="brut-sm bg-white px-2 py-1 font-mono text-sm font-bold text-ink">{rule}</code>}
      </div>
    </div>
  );
}

function TmTable({ m, hot }) {
  const syms = [...new Set(Object.values(m.delta).flatMap((r) => Object.keys(r)))].sort();
  return (
    <div className="overflow-x-auto">
      <table className="w-full border-collapse text-center font-mono text-sm">
        <caption className="label-mono mb-2 text-left font-bold text-ink">δ(state, read) = (next, write, move)</caption>
        <thead>
          <tr>
            <th className="border-2 border-ink bg-panel-2 px-2 py-1">state</th>
            {syms.map((s) => (
              <th key={s} className="border-2 border-ink bg-panel-2 px-2 py-1">
                {s === BLANK ? "␣" : s}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {Object.keys(m.delta).map((q) => (
            <tr key={q}>
              <th className="border-2 border-ink px-2 py-1 text-left">
                {q === m.start && "→ "}
                {q}
              </th>
              {syms.map((s) => {
                const r = m.delta[q][s];
                const on = hot && hot.state === q && hot.read === s;
                return (
                  <td key={s} className={`border-2 border-ink px-2 py-1 ${on ? "bg-accent font-bold text-white" : r ? "font-semibold" : "text-muted"}`}>
                    {r ? `${r[0]}, ${r[1] === BLANK ? "␣" : r[1]}, ${r[2]}` : "—"}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
      <p className="mt-1 text-xs text-muted">— = no rule: the machine halts and rejects. ␣ = blank.</p>
    </div>
  );
}

const cap = (t) => t.charAt(0).toUpperCase() + t.slice(1);
const ruleText = (s) => (s.missing ? `δ(${s.state}, ${s.read === BLANK ? "␣" : s.read}) undefined → reject` : `δ(${s.state}, ${s.read === BLANK ? "␣" : s.read}) = (${s.next}, ${s.write === BLANK ? "␣" : s.write}, ${s.move})`);

/* ---------- lesson ---------- */

function buildChapter({ m, machineKey, input, run, prediction }) {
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
  const initialTape = Object.fromEntries([...input].map((c, i) => [i, c]));
  const startView = <TapeView tape={initialTape} head={0} state={m.start} />;
  const shown = input || "ε";
  const decides = machineKey === "anbn";

  push("1 · Why", startView, {}, {
    label: "Beyond a stack",
    tag: "problem",
    title: "Some languages beat every PDA",
    body: "A stack can match 0s with 1s, but not 0ⁿ1ⁿ2ⁿ: once it pops to check the 1s, the count is gone. A Turing machine replaces the stack with a tape it can read, overwrite, and move along in both directions, as far as it likes.",
    keyIdea: "Tape + read/write head + finite control = a Turing machine.",
    changes: ["Unbounded tape, blank everywhere else", "Head moves Left or Right", "Can overwrite symbols"],
  });

  push("2 · Definition", startView, {}, {
    label: "7-tuple",
    tag: "concept",
    title: "M = (Q, Σ, Γ, δ, q0, q_accept, q_reject)",
    body: (
      <p>
        Input alphabet Σ, a bigger tape alphabet Γ (here it adds <code>X</code>, <code>Y</code> and the blank <code>␣</code>), and a transition
        function <code>δ(q, a) = (p, b, D)</code>: in state q reading a, write b, move D ∈ {"{L, R}"}, go to p. Reaching q_accept or q_reject halts
        immediately.
      </p>
    ),
    changes: ["δ(q, a) = (p, b, D)", "Halts only in accept or reject", "Missing rule = reject"],
    stage: <TmTable m={m} />,
  });

  push("3 · The machine", startView, { state: m.start }, {
    label: m.name,
    tag: "concept",
    title: `This machine: ${m.name}`,
    body: m.blurb,
    changes: Object.entries(m.meaning).map(([q, t]) => `${q}: ${t}`),
    stage: <TmTable m={m} />,
  });

  const moves = run.steps;
  const shownMoves = moves.slice(0, MAX_SHOWN_MOVES);
  push("4 · Run", startView, { state: m.start, moves: 0 }, {
    label: "Start",
    tag: "try it",
    title: `Run on ${shown}: head on cell 0, state ${m.start}`,
    body: prediction ? `You predicted “${prediction}”. ${moves.length} moves to go.` : `Predict above first. ${moves.length} moves to go.`,
    changes: [`Tape: ${input || "␣"}`],
  });
  shownMoves.forEach((s, k) => {
    const tapeAfter = s.after ?? s.tape;
    const headAfter = s.missing ? s.head : s.head + (s.move === "R" ? 1 : -1);
    const halting = s.missing || s.next === m.accept || s.next === m.reject;
    push(
      "4 · Run",
      <TapeView tape={tapeAfter} head={headAfter} state={s.next} rule={ruleText(s)} verdict={halting ? s.next === m.accept : undefined} />,
      { state: s.next, moves: k + 1 },
      {
        label: `${k + 1}`,
        tag: s.missing ? "watch out" : "try it",
        title: s.missing ? `${s.state} reading ${s.read === BLANK ? "␣" : s.read}: no rule` : `${s.state}: read ${s.read === BLANK ? "␣" : s.read}, write ${s.write === BLANK ? "␣" : s.write}, move ${s.move}`,
        body: s.missing ? "There is no transition for this pair, so the machine halts in the reject state." : `${cap(m.meaning[s.state] ?? "")}. Next state: ${s.next}.`,
        changes: [ruleText(s), `Tape: ${tapeText(tapeAfter) || "␣"}`],
      }
    );
  });
  if (moves.length > MAX_SHOWN_MOVES) {
    push("4 · Run", <TapeView tape={run.final.tape} head={run.final.head} state={run.final.state} verdict={run.accepted} />, { state: run.final.state, moves: moves.length }, {
      label: "…end",
      tag: "concept",
      title: `Skipping ahead ${moves.length - MAX_SHOWN_MOVES} moves`,
      body: "Same rules, many more moves. Turing machines are slow but thorough: this one zig-zags across the tape for every symbol it pairs up.",
      changes: [`Total moves: ${moves.length}`],
    });
  }
  const right = prediction ? (run.accepted ? "accept" : "reject") === prediction : null;
  push("4 · Run", <TapeView tape={run.final.tape} head={run.final.head} state={run.final.state} verdict={run.accepted} />, { state: run.final.state, moves: moves.length, verdict: run.accepted }, {
    label: "Halt",
    tag: run.accepted ? "recap" : "watch out",
    title: run.outcome === "limit" ? "Still running after the step limit" : `Halted in ${run.final.state}: ${run.accepted ? "accept" : "reject"}`,
    body: `${decides ? "" : `Tape now holds ${tapeText(run.final.tape) || "␣"}. `}${right === null ? "" : right ? "Your prediction was right." : "Your prediction was off."}`,
    changes: [`${moves.length} moves`, decides ? (run.accepted ? `${shown} is in 0ⁿ1ⁿ` : `${shown} is not in 0ⁿ1ⁿ`) : `Output: ${tapeText(run.final.tape) || "␣"}`],
  });

  push("5 · Halting", startView, {}, {
    label: "Halting",
    tag: "watch out",
    title: "Accept, reject, or run forever",
    body: "Unlike a DFA, a Turing machine might never halt. If it halts on every input, it decides its language (decidable). If it's only guaranteed to accept members, but may loop on non-members, it recognises the language (recognisable). The halting problem, telling whether any machine halts on any input, is undecidable.",
    keyIdea: "Decidable ⊂ recognisable, and some problems are neither.",
    changes: ["Decider: always halts", "Recogniser: may loop on “no”"],
  });

  push("6 · Big picture", startView, {}, {
    label: "Hierarchy",
    tag: "concept",
    title: "Regular ⊂ context-free ⊂ decidable ⊂ recognisable",
    body: "DFAs and regular expressions → regular languages. PDAs and grammars → context-free. Turing machines → everything any computer can compute. The Church–Turing thesis says any reasonable model of computation can be simulated by a Turing machine.",
    stage: (
      <div className="space-y-1.5">
        {[
          ["Regular", "DFA, NFA, regex", "(0+1)*01"],
          ["Context-free", "PDA, CFG", "0ⁿ1ⁿ, balanced ( )"],
          ["Decidable", "TM that always halts", "0ⁿ1ⁿ2ⁿ"],
          ["Recognisable", "TM", "halting problem (accepting half)"],
        ].map(([c, mdl, ex], i) => (
          <div key={c} className="brut-sm flex flex-wrap items-center gap-3 bg-white px-3 py-1.5 text-sm" style={{ marginLeft: i * 14 }}>
            <span className="w-28 font-bold text-ink">{c}</span>
            <span className="text-body">{mdl}</span>
            <span className="ml-auto font-mono text-xs text-muted">{ex}</span>
          </div>
        ))}
      </div>
    ),
    changes: ["Each class strictly contains the one before"],
  });

  push("Recap", startView, {}, {
    label: "Recap",
    tag: "recap",
    title: "Chapter recap: Turing Machines",
    body: (
      <ol className="list-decimal space-y-1 pl-5">
        <li>A TM has a tape, a head that moves L/R, and finite control.</li>
        <li>δ(q, a) = (p, b, D): read, write, move, change state.</li>
        <li>It halts only in accept or reject, and might loop forever.</li>
        <li>Deciders always halt; recognisers may not.</li>
        <li>Church–Turing: TMs capture everything computable.</li>
      </ol>
    ),
    changes: ["You've finished COSC 421's core chapters"],
  });

  const chips = (i) => {
    const mm = meta[i];
    return [
      { Icon: BookOpen, label: "Part", value: mm.part, highlight: true },
      { Icon: CircleDot, label: "State", value: mm.state ?? null },
      { Icon: Footprints, label: "Moves", value: mm.moves === undefined ? null : String(mm.moves) },
      { Icon: Flag, label: "Result", value: mm.verdict === undefined ? null : mm.verdict ? "accept" : "reject", tone: mm.verdict === undefined ? undefined : mm.verdict ? "good" : "bad" },
    ];
  };

  return {
    lesson: {
      crumb: "COSC 421 / Chapter 5",
      title: "Turing Machines",
      subtitle: `${m.name} on ${shown}, one move at a time.`,
      minutes: 14,
      level: "Core",
      legend: [
        { color: HOT, label: "head / state" },
        { color: "#bd9fe0", label: "marked (X, Y)" },
        { color: "#198754", label: "accept" },
        { color: "#dc3545", label: "reject" },
      ],
      learn: [
        { text: "Say what a TM adds over a PDA", step: 0 },
        { text: "Read δ(q, a) = (p, b, D)", step: starts["2 · Definition"] },
        { text: "Trace a TM move by move", step: starts["4 · Run"] + 1 },
        { text: "Decidable vs recognisable", step: starts["5 · Halting"] },
        { text: "Place each language class in the hierarchy", step: starts["6 · Big picture"] },
      ],
      world: (i) => worlds[i],
    },
    steps: steps.map((s, i) => ({ ...s, chips: chips(i) })),
  };
}

/* ---------- lab ---------- */

export default function TuringMachinesLab({ program, course, lesson }) {
  const [machineKey, setMachineKey] = useState("anbn");
  const [input, setInput] = useState("0011");
  const [pred, setPred] = useState({ key: null, value: null });
  const key = `${machineKey}|${input}`;
  const prediction = pred.key === key ? pred.value : null;
  const m = MACHINES[machineKey];
  const run = useMemo(() => runTm(m, input), [m, input]);
  const built = useMemo(() => (run.ok ? buildChapter({ m, machineKey, input, run, prediction }) : null), [m, machineKey, input, run, prediction]);
  const revealed = prediction && run.ok;

  return (
    <LabShell program={program} course={course} lesson={lesson} built={built} disabledReason={run.ok ? null : `Fix the input first: ${run.error}`} resetKey={key}>
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
        <LabPanel title={`Machine: ${m.name}`}>
          {run.ok && (
            <TapeView
              tape={revealed ? run.final.tape : Object.fromEntries([...input].map((c, i) => [i, c]))}
              head={revealed ? run.final.head : 0}
              state={revealed ? run.final.state : m.start}
              verdict={revealed ? run.accepted : undefined}
            />
          )}
          <TmTable m={m} />
        </LabPanel>
        <div className="space-y-5">
          <LabPanel title="Machine and input">
            <div className="grid grid-cols-2 gap-2">
              {Object.entries(MACHINES).map(([k, mm]) => (
                <button
                  key={k}
                  onClick={() => {
                    setMachineKey(k);
                    setInput(PRESETS[k][0]);
                  }}
                  aria-pressed={machineKey === k}
                  className={`brut-sm brut-press px-2 py-1.5 text-sm font-bold ${machineKey === k ? "bg-ink text-white" : "bg-white text-ink"}`}
                >
                  {mm.name}
                </button>
              ))}
            </div>
            <label className="mt-3 block text-sm font-semibold text-ink">
              Input over {"{0, 1}"} (up to 10 symbols)
              <input
                value={input}
                onChange={(e) => setInput(e.target.value.slice(0, 10))}
                spellCheck={false}
                className="mt-1 w-full rounded-md border-2 border-ink bg-white px-3 py-2 font-mono text-lg outline-none focus:ring-4 focus:ring-accent-bright/30"
              />
            </label>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {PRESETS[machineKey].map((p) => (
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
            <Predict value={prediction} onChange={(v) => setPred({ key, value: v })} verdict={run.ok ? run.accepted : null} disabled={!run.ok} />
            <p className="mt-3 text-sm text-body">
              {revealed
                ? `Halted after ${run.steps.length} moves${machineKey === "increment" ? ` with ${tapeText(run.final.tape)} on the tape` : ""}.`
                : machineKey === "increment"
                  ? "This machine always accepts; predict accept, then check what it leaves on the tape."
                  : "Will the machine accept? Guess before you look."}
            </p>
          </LabPanel>
        </div>
      </div>
    </LabShell>
  );
}
