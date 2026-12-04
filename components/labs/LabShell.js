"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { BookOpen, Clock, Lock } from "lucide-react";
import StepPlayer from "@/components/StepPlayer";

/**
 * Layout for a course lab: header, the interactive tool, then Form check.
 * resetKey: changes whenever the input changes, so the player starts fresh on a new trace.
 */
export default function LabShell({ program, course, lesson, children, built, disabledReason, resetKey }) {
  const [open, setOpen] = useState(false);
  const playerRef = useRef(null);
  const openFormCheck = () => {
    setOpen(true);
    setTimeout(() => playerRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }), 50);
  };
  const courseHref = `/programs/${program.slug}/${course.slug}`;
  const others = course.lessons.filter((l) => l.slug !== lesson.slug);

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
      <nav className="label-mono mb-5 flex flex-wrap gap-1 font-semibold text-muted" aria-label="Breadcrumb">
        <Link href="/programs" className="hover:text-ink">
          Programs
        </Link>
        /
        <Link href={courseHref} className="hover:text-ink">
          {course.code}
        </Link>
        / <span className="text-ink">{lesson.title}</span>
      </nav>

      <header className="mb-8 flex flex-wrap items-end gap-4">
        <div className="min-w-0">
          <span className="brut-sm label-mono inline-block px-2 py-0.5 font-bold text-ink" style={{ background: course.tint }}>
            {course.code} · {course.title}
          </span>
          <h1 className="display mt-3 text-4xl sm:text-5xl">
            {lesson.chapter && <span className="block text-lg tracking-normal text-muted">Chapter {lesson.chapter}</span>}
            {lesson.title}
          </h1>
          <p className="mt-3 max-w-2xl text-lg text-body">{lesson.summary}</p>
        </div>
        <div className="ml-auto flex gap-2">
          <span className="brut-sm label-mono flex items-center gap-1.5 bg-white px-2.5 py-1 font-bold text-ink">
            <Clock size={13} /> {lesson.minutes} min
          </span>
          <span className="brut-sm label-mono flex items-center gap-1.5 bg-[#7fd3a4] px-2.5 py-1 font-bold text-ink">
            <Lock size={12} /> In your browser
          </span>
        </div>
      </header>

      {lesson.parts?.length > 0 && (
        <div className="brut mb-6 p-4">
          <div className="label-mono font-bold text-ink">In this chapter</div>
          <ol className="mt-2 flex flex-wrap gap-2">
            {lesson.parts.map((p, i) => (
              <li key={p} className="brut-sm flex items-center gap-1.5 bg-white px-2 py-1 text-sm font-semibold text-ink">
                <span className="font-mono text-xs text-muted">{i + 1}</span> {p}
              </li>
            ))}
          </ol>
        </div>
      )}

      {children}

      <div className="brut mt-8 flex flex-wrap items-center gap-4 p-5" style={{ background: course.tint }}>
        <div className="flex-1">
          <div className="text-lg font-extrabold text-ink">Step through it, on your input</div>
          <div className="text-sm font-medium text-ink/85">
            {disabledReason || "Form check replays exactly what the machine does with what you typed, one step at a time."}
          </div>
        </div>
        <button
          onClick={open ? () => setOpen(false) : openFormCheck}
          disabled={!!disabledReason}
          className="brut-sm brut-press bg-ink px-6 py-3 font-bold text-white disabled:opacity-40"
        >
          {open ? "Hide Form check" : "Start Form check"}
        </button>
      </div>

      <div ref={playerRef} className="scroll-mt-24">
        <AnimatePresence>
          {open && built && !disabledReason && (
            <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} exit={{ opacity: 0, height: 0 }} className="mt-6 overflow-hidden">
              <StepPlayer key={resetKey} lesson={built.lesson} steps={built.steps} />
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      <section className="mt-14 grid gap-5 lg:grid-cols-2">
        <div className="brut p-5">
          <h2 className="label-mono flex items-center gap-2 font-bold text-ink">
            <BookOpen size={14} /> Sources
          </h2>
          <ul className="mt-2 space-y-1 text-sm text-body">
            {course.sources?.map((s) => (
              <li key={s.label}>
                {s.href ? (
                  <a href={s.href} target="_blank" rel="noreferrer" className="font-semibold text-accent underline underline-offset-2">
                    {s.label}
                  </a>
                ) : (
                  s.label
                )}
              </li>
            ))}
          </ul>
          <p className="mt-3 text-xs text-muted">{program.disclaimer}</p>
        </div>
        <div className="brut p-5">
          <h2 className="label-mono font-bold text-ink">More in {course.code}</h2>
          <ul className="mt-2 space-y-1.5 text-sm">
            {others.map((l) =>
              l.status === "live" ? (
                <li key={l.slug}>
                  <Link href={`${courseHref}/${l.slug}`} className="font-semibold text-accent underline underline-offset-2">
                    {l.chapter && `${l.chapter}. `}
                    {l.title}
                  </Link>
                </li>
              ) : (
                <li key={l.slug} className="text-muted">
                  {l.chapter && `${l.chapter}. `}
                  {l.title} <span className="label-mono text-[10px]">soon</span>
                </li>
              )
            )}
          </ul>
        </div>
      </section>
    </div>
  );
}

/** Two-button "predict before you look" check. value: "accept" | "reject" | null. */
export function Predict({ value, onChange, verdict, disabled }) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <span className="text-sm font-bold text-ink">Your prediction:</span>
      {["accept", "reject"].map((v) => (
        <button
          key={v}
          disabled={disabled}
          onClick={() => onChange(v)}
          aria-pressed={value === v}
          className={`brut-sm brut-press px-3 py-1.5 text-sm font-bold capitalize disabled:opacity-40 ${
            value === v ? "bg-ink text-white" : "bg-white text-ink"
          }`}
        >
          {v}
        </button>
      ))}
      {value && verdict !== null && (
        <span
          role="status"
          className={`brut-sm ml-1 px-3 py-1.5 text-sm font-bold ${
            (verdict ? "accept" : "reject") === value ? "bg-[#7fd3a4] text-ink" : "bg-[#f4a3a3] text-ink"
          }`}
        >
          {verdict ? "Accepted" : "Rejected"}: {(verdict ? "accept" : "reject") === value ? "you called it" : "not this time"}
        </span>
      )}
    </div>
  );
}

/** Small labelled panel used by every lab. */
export function LabPanel({ title, right, children, className = "" }) {
  return (
    <div className={`brut overflow-hidden ${className}`}>
      <div className="flex items-center justify-between gap-2 border-b-2 border-ink bg-panel-2 px-4 py-2">
        <span className="label-mono font-bold text-ink">{title}</span>
        {right}
      </div>
      <div className="p-4">{children}</div>
    </div>
  );
}
