"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Clock, Lock } from "lucide-react";
import StepPlayer from "@/components/StepPlayer";
import { SYSTEM_LESSONS } from "@/lib/systemDesign";

/** Layout for a system design lesson: header, interactive model, then Form check. */
export default function SystemShell({ lesson, built, disabledReason, resetKey, children }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  const others = SYSTEM_LESSONS.filter((l) => l.slug !== lesson.slug);
  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
      <nav className="label-mono mb-5 flex gap-1 font-semibold text-muted" aria-label="Breadcrumb">
        <Link href="/system-design" className="hover:text-ink">
          System design
        </Link>
        / <span className="text-ink">{lesson.title}</span>
      </nav>
      <header className="mb-6 flex flex-wrap items-end gap-4">
        <div className="min-w-0">
          <span className="brut-sm label-mono inline-block px-2 py-0.5 font-bold text-ink" style={{ background: lesson.tint }}>
            Gym floor · system design
          </span>
          <h1 className="display mt-3 text-4xl sm:text-5xl">{lesson.title}</h1>
          <p className="mt-3 max-w-2xl text-lg text-body">{lesson.summary}</p>
        </div>
        <div className="ml-auto flex gap-2">
          <span className="brut-sm label-mono flex items-center gap-1.5 bg-white px-2.5 py-1 font-bold text-ink">
            <Clock size={13} /> {lesson.minutes} min
          </span>
          <span className="brut-sm label-mono flex items-center gap-1.5 bg-[#7fd3a4] px-2.5 py-1 font-bold text-ink">
            <Lock size={12} /> Simulated
          </span>
        </div>
      </header>
      <div className="brut mb-6 p-4">
        <div className="label-mono font-bold text-ink">In this lesson</div>
        <ol className="mt-2 flex flex-wrap gap-2">
          {lesson.parts.map((p, i) => (
            <li key={p} className="brut-sm flex items-center gap-1.5 bg-white px-2 py-1 text-sm font-semibold text-ink">
              <span className="font-mono text-xs text-muted">{i + 1}</span> {p}
            </li>
          ))}
        </ol>
      </div>
      {children}
      <div className="brut mt-8 flex flex-wrap items-center gap-4 p-5" style={{ background: lesson.tint }}>
        <div className="flex-1">
          <div className="text-lg font-extrabold text-ink">Step through it, with your numbers</div>
          <div className="text-sm font-medium text-ink/85">{disabledReason || "Form check replays the simulation one event at a time, like a whiteboard walkthrough."}</div>
        </div>
        <button
          onClick={() => {
            setOpen(!open);
            if (!open) setTimeout(() => ref.current?.scrollIntoView({ behavior: "smooth", block: "start" }), 50);
          }}
          disabled={!!disabledReason}
          className="brut-sm brut-press bg-ink px-6 py-3 font-bold text-white disabled:opacity-40"
        >
          {open ? "Hide Form check" : "Start Form check"}
        </button>
      </div>
      <div ref={ref} className="scroll-mt-24">
        <AnimatePresence>
          {open && built && !disabledReason && (
            <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} exit={{ opacity: 0, height: 0 }} className="mt-6 overflow-hidden">
              <StepPlayer key={resetKey} lesson={built.lesson} steps={built.steps} />
            </motion.div>
          )}
        </AnimatePresence>
      </div>
      <section className="mt-14">
        <h2 className="display text-2xl">More on the gym floor</h2>
        <div className="mt-4 grid gap-4 sm:grid-cols-3">
          {others.map((l) => (
            <Link key={l.slug} href={`/system-design/${l.slug}`} className="brut brut-hover p-4">
              <div className="font-extrabold text-ink">{l.title}</div>
              <div className="mt-1 text-xs text-body">{l.summary}</div>
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}

export function Panel({ title, right, children }) {
  return (
    <div className="brut overflow-hidden">
      <div className="flex items-center justify-between gap-2 border-b-2 border-ink bg-panel-2 px-4 py-2">
        <span className="label-mono font-bold text-ink">{title}</span>
        {right}
      </div>
      <div className="p-4">{children}</div>
    </div>
  );
}

export const inputCls = "w-full rounded-md border-2 border-ink bg-white px-3 py-2 font-mono text-sm outline-none focus:ring-4 focus:ring-accent-bright/30";

export function NumberField({ label, value, onChange, min, max }) {
  return (
    <label className="text-sm font-semibold text-ink">
      {label}
      <input
        type="number"
        min={min}
        max={max}
        value={value}
        onChange={(e) => onChange(Math.max(min, Math.min(max, Number(e.target.value) || min)))}
        className={`mt-1 ${inputCls}`}
      />
    </label>
  );
}
