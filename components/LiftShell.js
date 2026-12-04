"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Lock } from "lucide-react";
import StepPlayer from "./StepPlayer";
import LiftIntro from "./LiftIntro";
import { CATEGORY_STYLE, LIFTS } from "@/lib/lifts";

/**
 * Standard lift page layout: header, the tool itself, the Form check button
 * and the StepPlayer, then related lifts.
 *
 * Props: lift (registry entry), children (the tool UI), lesson (the Form check lesson
 * built from the current input as { lesson, steps }), formCheckDisabledReason (string if input is invalid).
 */
export default function LiftShell({ lift, children, lesson, formCheckDisabledReason, resetKey }) {
  const [open, setOpen] = useState(false);
  const playerRef = useRef(null);

  const openFormCheck = () => {
    setOpen(true);
    setTimeout(() => playerRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }), 50);
  };

  const related = LIFTS.filter((l) => l.slug !== lift.slug).slice(0, 3);

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
      <nav className="label-mono mb-5 font-semibold text-muted">
        <Link href="/" className="hover:text-ink">
          Lifts
        </Link>{" "}
        / <span className="text-ink">{lift.name}</span>
      </nav>

      <div className="mb-8 flex flex-wrap items-end gap-4">
        <div>
          <h1 className="display flex items-center gap-4 text-4xl sm:text-5xl">
            <span className="brut-sm flex h-12 w-12 shrink-0 items-center justify-center text-ink" style={{ background: CATEGORY_STYLE[lift.category].tint }}>
              <lift.icon size={24} strokeWidth={2} />
            </span>
            {lift.name}
          </h1>
          <p className="mt-3 text-lg text-body">{lift.tagline}</p>
        </div>
        <span className="brut-sm label-mono ml-auto bg-[#7fd3a4] px-2.5 py-1 font-bold text-ink">
          <Lock size={12} className="mr-1 inline -translate-y-px" />
          Runs 100% in your browser
        </span>
      </div>

      {lift.about && <LiftIntro about={lift.about} />}

      {children}

      {/* Form check CTA */}
      <div className="brut mt-8 flex flex-wrap items-center gap-4 bg-[var(--cat-security)] p-5">
        <div className="flex-1">
          <div className="text-lg font-extrabold text-ink">See how it works, on your input</div>
          <div className="text-sm font-medium text-ink/85">{formCheckDisabledReason || lift.formCheck}</div>
        </div>
        <button
          onClick={open ? () => setOpen(false) : openFormCheck}
          disabled={!!formCheckDisabledReason}
          className="brut-sm brut-press bg-ink px-6 py-3 font-bold text-white disabled:opacity-40"
        >
          {open ? "Hide Form check" : "Start Form check"}
        </button>
      </div>

      <div ref={playerRef} className="scroll-mt-20">
        <AnimatePresence>
          {open && lesson && !formCheckDisabledReason && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              exit={{ opacity: 0, height: 0 }}
              className="mt-6 overflow-hidden"
            >
              <StepPlayer key={resetKey} lesson={lesson.lesson} steps={lesson.steps} />
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      <section className="mt-16">
        <h2 className="display text-3xl">More lifts</h2>
        <div className="mt-4 grid gap-3 sm:grid-cols-3">
          {related.map((l) =>
            l.status === "live" ? (
              <Link
                key={l.slug}
                href={`/lifts/${l.slug}`}
                className="brut brut-hover p-4"
              >
                <div className="flex items-center gap-2 text-sm font-bold text-ink">
                  <l.icon size={16} strokeWidth={1.8} className="text-accent" /> {l.name}
                </div>
                <div className="mt-1 text-xs text-body">{l.tagline}</div>
              </Link>
            ) : (
              <div key={l.slug} className="brut p-4 opacity-70">
                <div className="flex items-center gap-2 text-sm font-medium">
                  <l.icon size={16} strokeWidth={1.8} /> {l.name} <span className="text-[10px] uppercase text-muted">soon</span>
                </div>
                <div className="mt-1 text-xs text-muted">{l.tagline}</div>
              </div>
            )
          )}
        </div>
      </section>
    </div>
  );
}
