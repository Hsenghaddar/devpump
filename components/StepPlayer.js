"use client";

import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  CircleCheck,
  ChartNoAxesColumnIncreasing,
  Clock,
  Lightbulb,
  ListOrdered,
  Lock,
  Pause,
  Play,
  RotateCcw,
} from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";

const TAGS = {
  problem: { label: "Problem", cls: "bg-bad/10 text-bad border-bad/30" },
  concept: { label: "Concept", cls: "bg-accent-soft text-accent border-accent/30" },
  "try it": { label: "Try it", cls: "bg-good/10 text-good border-good/30" },
  "watch out": { label: "Watch out", cls: "bg-warn/10 text-warn border-warn/30" },
  recap: { label: "Recap", cls: "bg-purple/10 text-purple border-purple/30" },
};

/** One metric chip in the stage's top row. */
function Chip({ chip }) {
  const { Icon, label, value, highlight, tone } = chip;
  const filled = value !== null && value !== undefined;
  const toneCls =
    tone === "bad" ? "text-bad" : tone === "good" ? "text-good" : highlight ? "text-accent" : "text-text";
  return (
    <div
      className={`brut-sm min-w-[120px] flex-1 px-3 py-2 transition-colors ${highlight && filled ? "bg-[var(--cat-security)]" : "bg-white"}`}
    >
      <div className="flex items-center gap-1.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-ink/70">
        {Icon && <Icon size={12} />} {label}
      </div>
      <AnimatePresence mode="wait">
        <motion.div
          key={String(value)}
          initial={{ opacity: 0, y: 4 }}
          animate={{ opacity: 1, y: 0 }}
          className={`mt-0.5 truncate text-lg font-bold ${filled ? toneCls : "text-muted"}`}
        >
          {filled ? value : "—"}
        </motion.div>
      </AnimatePresence>
    </div>
  );
}

/**
 * Lesson-style Form check player.
 *
 * lesson: { crumb, title, subtitle, minutes, level, legend: [{color,label}], learn: [{text, step}] }
 * steps:  [{ label, tag, title, body, keyIdea, changes: string[], stage, chips: [{Icon,label,value,highlight,tone}] }]
 * lesson.world(step) optionally renders one scene that persists and grows across steps.
 */
export default function StepPlayer({ lesson, steps }) {
  const [index, setIndex] = useState(0);
  const [maxSeen, setMaxSeen] = useState(0);
  const [paused, setPaused] = useState(false);
  const [replayKey, setReplayKey] = useState(0);
  const rootRef = useRef(null);
  const stageRef = useRef(null);

  const total = steps.length;
  const i = Math.min(index, total - 1);
  const step = steps[i];
  const next = steps[i + 1];

  const goTo = useCallback(
    (n) => {
      const to = Math.max(0, Math.min(total - 1, n));
      setIndex(to);
      setMaxSeen((m) => Math.max(m, to));
      setPaused(false);
    },
    [total]
  );

  const replay = useCallback(() => {
    setReplayKey((k) => k + 1);
    setPaused(false);
  }, []);

  // Freeze / resume SVG SMIL animations (travelling dots) along with the CSS ones.
  useEffect(() => {
    stageRef.current?.querySelectorAll("svg").forEach((svg) => {
      if (paused) svg.pauseAnimations?.();
      else svg.unpauseAnimations?.();
    });
  }, [paused, i, replayKey]);

  useEffect(() => {
    const onKey = (e) => {
      const tag = e.target?.tagName;
      if (["INPUT", "TEXTAREA", "SELECT", "BUTTON"].includes(tag) || e.target?.isContentEditable) return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const r = rootRef.current?.getBoundingClientRect();
      if (!r || r.bottom < 0 || r.top > window.innerHeight) return;
      if (e.key === "ArrowRight") {
        e.preventDefault();
        goTo(i + 1);
      } else if (e.key === "ArrowLeft") {
        e.preventDefault();
        goTo(i - 1);
      } else if (e.key === " ") {
        e.preventDefault();
        setPaused((p) => !p);
      } else if (e.key.toLowerCase() === "r") {
        replay();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [i, goTo, replay]);

  if (!total) return null;
  const tag = TAGS[step.tag] ?? TAGS.concept;
  const learned = lesson.learn.filter((l) => maxSeen >= l.step).length;

  return (
    <div ref={rootRef} className="space-y-4">
      {/* Lesson header + stage */}
      <div className="brut p-4 sm:p-6">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-mono text-xs text-muted">{lesson.crumb}</span>
          <div className="ml-auto flex flex-wrap gap-2 text-xs">
            <span className="brut-sm flex items-center gap-1.5 bg-white px-2.5 py-1 font-semibold text-ink">
              <Clock size={13} className="text-warn" /> {lesson.minutes} min
            </span>
            <span className="brut-sm flex items-center gap-1.5 bg-white px-2.5 py-1 font-semibold text-ink">
              <ChartNoAxesColumnIncreasing size={13} className="text-good" /> {lesson.level}
            </span>
            <span className="brut-sm flex items-center gap-1.5 bg-white px-2.5 py-1 font-semibold text-ink">
              <ListOrdered size={13} className="text-info" /> {total} steps
            </span>
          </div>
        </div>
        <h2 className="mt-3 text-3xl font-bold tracking-tight">{lesson.title}</h2>
        <p className="mt-1 text-muted">{lesson.subtitle}</p>

        {/* Stage */}
        <div
          ref={stageRef}
          className={`stage-grid brut-flat relative mt-5 overflow-hidden ${paused ? "stage-paused" : ""}`}
        >
          {step.chips?.length > 0 && (
            <div className="relative z-10 flex flex-wrap gap-2 p-3">
              {step.chips.map((c) => (
                <Chip key={c.label} chip={c} />
              ))}
            </div>
          )}
          <div className="relative min-h-[300px] px-3 pb-4 sm:px-6">
            {/* The lesson world persists across steps and grows; only Replay restarts it. */}
            {lesson.world && (
              <div key={`world-${replayKey}`} className="py-2">
                {lesson.world(i)}
              </div>
            )}
            <AnimatePresence mode="wait">
              {step.stage && (
                <motion.div
                  key={`${i}-${replayKey}`}
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.2 }}
                  className={lesson.world ? "brut-sm mt-2 bg-white p-4" : "py-3"}
                >
                  {lesson.world && (
                    <div className="mb-3 font-mono text-[10px] font-bold uppercase tracking-widest text-muted">
                      On your data
                    </div>
                  )}
                  {step.stage}
                </motion.div>
              )}
            </AnimatePresence>
          </div>
          <div className="relative z-10 flex flex-wrap items-center gap-3 border-t-2 border-ink bg-white px-4 py-3">
            <div className="flex flex-wrap gap-4">
              {lesson.legend.map((l) => (
                <span key={l.label} className="flex items-center gap-1.5 font-mono text-xs text-muted">
                  <span className="h-2.5 w-2.5 rounded-full border border-white" style={{ background: l.color }} />
                  {l.label}
                </span>
              ))}
            </div>
            <div className="ml-auto flex gap-2">
              <button
                onClick={replay}
                className="brut-sm brut-press flex items-center gap-1.5 bg-white px-3.5 py-1.5 text-sm font-bold text-ink"
              >
                <RotateCcw size={14} /> Replay
              </button>
              <button
                onClick={() => setPaused((p) => !p)}
                className="brut-sm brut-press flex items-center gap-1.5 bg-white px-3.5 py-1.5 text-sm font-bold text-ink"
              >
                {paused ? <Play size={14} /> : <Pause size={14} />} {paused ? "Play" : "Pause"}
              </button>
            </div>
          </div>
        </div>

        {/* In this lesson: stepper */}
        <div className="mt-5">
          <div className="flex items-center justify-between font-mono text-[11px] uppercase tracking-widest text-muted">
            <span>In this lesson</span>
            <span className="normal-case tracking-normal">
              Step {i + 1} of {total}
            </span>
          </div>
          <div className="thin-scroll mt-3 overflow-x-auto pb-1">
            <ol className="flex min-w-max items-start">
              {steps.map((s, n) => {
                const done = n !== i && n <= maxSeen;
                const current = n === i;
                const locked = n > maxSeen + 1;
                return (
                  <li key={n} className="flex items-start">
                    {n > 0 && (
                      <div className={`mt-[15px] h-0.5 w-8 sm:w-10 ${n <= maxSeen ? "bg-accent" : "bg-line"}`} />
                    )}
                    <button
                      onClick={() => !locked && goTo(n)}
                      disabled={locked}
                      className="flex w-16 flex-col items-center gap-1.5 disabled:cursor-not-allowed"
                      title={locked ? "Finish the earlier steps first" : s.label}
                    >
                      <span
                        className={`flex h-8 w-8 items-center justify-center rounded-full font-mono text-xs font-bold transition ${
                          current
                            ? "bg-accent text-accent-ink ring-4 ring-accent/25"
                            : done
                              ? "border-2 border-accent bg-accent/15 text-accent"
                              : locked
                                ? "border border-dashed border-muted/50 text-muted"
                                : "border-2 border-line text-text"
                        }`}
                      >
                        {locked ? <Lock size={12} /> : n + 1}
                      </span>
                      <span
                        className={`w-full truncate text-center text-[11px] leading-tight ${
                          current ? "font-semibold text-text" : "text-muted"
                        }`}
                      >
                        {s.label}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ol>
          </div>
        </div>
      </div>

      {/* Step card + You'll learn */}
      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
        <div className="brut p-5 sm:p-6">
          <AnimatePresence mode="wait">
            <motion.div
              key={i}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.2 }}
            >
              <div className="flex items-center justify-between">
                <span className="font-mono text-xs uppercase tracking-widest text-muted">
                  Step {i + 1} / {total}
                </span>
                <span className={`rounded-md border px-2 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider ${tag.cls}`}>
                  {tag.label}
                </span>
              </div>
              <h3 className="mt-3 text-xl font-bold tracking-tight">{step.title}</h3>
              {step.body && <div className="mt-2 space-y-3 text-[15px] leading-relaxed text-body">{step.body}</div>}
              {step.changes?.length > 0 && (
                <div className="mt-5">
                  <div className="font-mono text-[10px] font-bold uppercase tracking-widest text-muted">What changed</div>
                  <ul className="mt-2 space-y-1.5">
                    {step.changes.map((c) => (
                      <li key={c} className="flex items-start gap-2 text-sm">
                        <CircleCheck size={15} className="mt-0.5 shrink-0 text-good" />
                        <span>{c}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              {step.keyIdea && (
                <div className="mt-5 brut-sm flex gap-3 bg-[var(--cat-text)] p-4">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded border-2 border-ink bg-white">
                    <Lightbulb size={15} className="text-ink" />
                  </span>
                  <div>
                    <div className="font-mono text-[10px] font-bold uppercase tracking-widest text-ink">Key idea</div>
                    <div className="mt-0.5 text-sm leading-relaxed">{step.keyIdea}</div>
                  </div>
                </div>
              )}
            </motion.div>
          </AnimatePresence>

          <div className="mt-6 flex flex-wrap gap-3">
            <button
              onClick={() => goTo(i - 1)}
              disabled={i === 0}
              className="brut-sm brut-press flex items-center gap-2 bg-white px-5 py-2.5 font-bold text-ink disabled:opacity-40"
            >
              <ArrowLeft size={16} /> Back
            </button>
            <button
              onClick={() => (next ? goTo(i + 1) : goTo(0))}
              className="brut-sm brut-press flex flex-1 items-center justify-center gap-2 bg-accent px-5 py-2.5 font-bold text-white"
            >
              {next ? (
                <>
                  Next: {next.label} <ArrowRight size={16} />
                </>
              ) : (
                <>
                  Start over <RotateCcw size={15} />
                </>
              )}
            </button>
          </div>
          <div className="mt-4 hidden items-center justify-center gap-2 font-mono text-[11px] text-muted sm:flex">
            <kbd className="kbd">←</kbd>
            <kbd className="kbd">→</kbd> step ·
            <kbd className="kbd">R</kbd> replay ·
            <kbd className="kbd">Space</kbd> pause
          </div>
        </div>

        <div className="brut p-5">
          <div className="flex items-center justify-between font-mono text-[11px] uppercase tracking-widest text-muted">
            <span>You&apos;ll learn</span>
            <span>
              {learned}/{lesson.learn.length}
            </span>
          </div>
          <ul className="mt-3 space-y-2.5">
            {lesson.learn.map((l) => {
              const ok = maxSeen >= l.step;
              return (
                <li key={l.text} className="flex items-start gap-2.5 text-sm">
                  <span
                    className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded border ${
                      ok ? "border-accent bg-accent text-accent-ink" : "border-line"
                    }`}
                  >
                    {ok && <Check size={11} strokeWidth={3} />}
                  </span>
                  <span className={ok ? "text-text" : "text-muted"}>{l.text}</span>
                </li>
              );
            })}
          </ul>
        </div>
      </div>
    </div>
  );
}
