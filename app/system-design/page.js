import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { SYSTEM_LESSONS } from "@/lib/systemDesign";

export const metadata = {
  title: "System design: the gym floor",
  description: "Interactive system design lessons: caching, load balancing, rate limiting and consistent hashing, simulated with your numbers.",
};

export default function SystemDesignPage() {
  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
      <p className="label-mono font-semibold text-muted">The gym floor</p>
      <h1 className="display mt-3 text-5xl sm:text-6xl">
        System <span className="hl-box">design</span>
      </h1>
      <p className="mt-5 max-w-2xl text-lg text-body">
        How real systems stay fast and standing. Each lesson is a small simulation: change the numbers, then step through what happens.
      </p>
      <div className="mt-10 grid gap-5 sm:grid-cols-2">
        {SYSTEM_LESSONS.map((l, i) => (
          <Link key={l.slug} href={`/system-design/${l.slug}`} className="brut brut-hover flex flex-col p-5">
            <div className="flex items-center justify-between">
              <span className="brut-sm flex h-10 w-10 items-center justify-center font-mono text-lg font-black text-ink" style={{ background: l.tint }}>
                {i + 1}
              </span>
              <span className="label-mono font-bold text-muted">{l.minutes} min</span>
            </div>
            <h2 className="mt-3 text-xl font-extrabold text-ink">{l.title}</h2>
            <p className="mt-1 text-sm text-body">{l.summary}</p>
            <div className="mt-3 flex flex-wrap gap-1.5">
              {l.parts.map((p) => (
                <span key={p} className="rounded border-[1.5px] border-ink/40 px-1.5 py-0.5 text-[11px] font-semibold text-ink">
                  {p}
                </span>
              ))}
            </div>
            <span className="mt-auto inline-flex items-center gap-1 pt-4 text-sm font-bold text-accent">
              Start lesson <ArrowRight size={15} />
            </span>
          </Link>
        ))}
      </div>
      <p className="mt-8 text-sm text-body">
        Want the full request journey too? See the{" "}
        <Link href="/lifts/http" className="font-semibold text-accent underline">
          HTTP Request Inspector
        </Link>
        .
      </p>
    </div>
  );
}
