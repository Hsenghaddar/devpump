import Link from "next/link";
import { ArrowRight, Eye, MousePointerClick, Play, Zap } from "lucide-react";
import { CATEGORIES, CATEGORY_STYLE, LIFTS } from "@/lib/lifts";
import { SYSTEM_LESSONS } from "@/lib/systemDesign";

function LiftCard({ lift }) {
  const live = lift.status === "live";
  const { tint } = CATEGORY_STYLE[lift.category];
  const inner = (
    <div className={`brut flex h-full flex-col p-5 ${live ? "brut-hover" : "opacity-70"}`}>
      <div className="mb-4 flex items-start justify-between">
        <span className="brut-sm flex h-11 w-11 items-center justify-center text-ink" style={{ background: tint }}>
          <lift.icon size={22} strokeWidth={2} />
        </span>
        {live ? (
          <span className="label-mono rounded border-2 border-ink bg-[#7fd3a4] px-1.5 py-0.5 text-[10px] font-bold text-ink">live</span>
        ) : (
          <span className="label-mono rounded border-2 border-ink/40 px-1.5 py-0.5 text-[10px] font-bold text-muted">soon</span>
        )}
      </div>
      <h3 className="text-lg font-extrabold tracking-tight text-ink">{lift.name}</h3>
      <p className="mt-1 text-sm text-body">{lift.tagline}</p>
      <p className="mt-4 border-t-2 border-dashed border-ink/25 pt-3 text-xs leading-relaxed text-body">
        <span className="font-bold text-ink">Form check:</span> {lift.formCheck}
      </p>
      {live && (
        <span className="mt-4 inline-flex items-center gap-1 text-sm font-bold text-accent">
          Open lift <ArrowRight size={15} />
        </span>
      )}
    </div>
  );
  return live ? (
    <Link href={`/lifts/${lift.slug}`} className="block h-full">
      {inner}
    </Link>
  ) : (
    inner
  );
}

const REP = [
  { Icon: MousePointerClick, title: "Paste", body: "Drop in your token, pattern or text. Nothing leaves your browser.", tint: "var(--cat-security)" },
  { Icon: Zap, title: "Lift", body: "The tool does its job instantly, like any good dev tool should.", tint: "var(--cat-time)" },
  { Icon: Eye, title: "Form check", body: "Watch how it works, step by step, on your own data.", tint: "var(--cat-text)" },
];

export default function Home() {
  const live = LIFTS.filter((l) => l.status === "live");
  const counts = Object.keys(CATEGORIES).map((k) => [k, LIFTS.filter((l) => l.category === k).length]);
  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
      {/* Hero */}
      <section className="grid gap-8 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        <div>
          <p className="label-mono flex items-center gap-2 font-semibold text-ink">
            <span className="h-2.5 w-2.5 rounded-full border-2 border-ink bg-[#7fd3a4]" /> devpump · runs in your browser
          </p>
          <span className="brut-sm label-mono mt-3 inline-flex items-center gap-1.5 bg-[var(--cat-time)] px-2 py-1 text-[11px] font-bold text-ink">
            {live.length} live lifts · more every week
          </span>
          <h1 className="display mt-5 text-5xl sm:text-7xl">
            Get your
            <br />
            dev reps in.
          </h1>
          <p className="display mt-4 text-3xl sm:text-4xl">
            Then <span className="hl-box">see how</span>
            <br />
            it works.
          </p>
          <p className="mt-6 max-w-xl text-lg leading-relaxed text-body">
            Free dev tools that teach. <strong className="text-ink">Use the tool, then hit Form check</strong> and watch it
            explained step by step on <strong className="text-ink">your own data</strong>.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link
              href="/lifts/jwt"
              className="brut-sm brut-press inline-flex items-center gap-2 bg-accent px-5 py-3 font-bold text-white"
            >
              <Play size={16} fill="currentColor" /> Try the JWT lift
            </Link>
            <Link href="#lifts" className="brut-sm brut-press inline-flex items-center gap-2 bg-white px-5 py-3 font-bold text-ink">
              Browse lifts
            </Link>
          </div>
        </div>

        {/* Right rail: live lifts + categories */}
        <div className="space-y-4">
          <div className="label-mono font-semibold text-muted">Start here</div>
          {live.map((l) => (
            <Link key={l.slug} href={`/lifts/${l.slug}`} className="brut brut-hover flex items-center gap-4 p-4">
              <span
                className="brut-sm flex h-12 w-12 shrink-0 items-center justify-center text-ink"
                style={{ background: CATEGORY_STYLE[l.category].tint }}
              >
                <l.icon size={22} strokeWidth={2} />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block font-extrabold text-ink">{l.name}</span>
                <span className="block text-sm text-body">{l.tagline}</span>
              </span>
              <ArrowRight size={18} className="shrink-0 text-ink" />
            </Link>
          ))}
          <div className="brut p-4">
            <div className="label-mono font-semibold text-muted">Categories</div>
            <div className="mt-3 flex flex-wrap gap-2">
              {counts.map(([k, n]) => {
                const { tint, Icon } = CATEGORY_STYLE[k];
                return (
                  <span key={k} className="brut-sm flex items-center gap-1.5 px-2 py-1 text-xs font-bold text-ink" style={{ background: tint }}>
                    <Icon size={13} strokeWidth={2.2} /> {CATEGORIES[k]} <span className="font-mono">{n}</span>
                  </span>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* How a rep works */}
      <section className="mt-20">
        <h2 className="display text-3xl sm:text-4xl">How a rep works</h2>
        <div className="mt-6 grid gap-5 sm:grid-cols-3">
          {REP.map((r, n) => (
            <div key={r.title} className="brut p-5">
              <div className="flex items-center justify-between">
                <span className="brut-sm flex h-10 w-10 items-center justify-center text-ink" style={{ background: r.tint }}>
                  <r.Icon size={20} strokeWidth={2} />
                </span>
                <span className="font-mono text-2xl font-black text-ink/25">0{n + 1}</span>
              </div>
              <h3 className="mt-4 text-lg font-extrabold text-ink">{r.title}</h3>
              <p className="mt-1 text-sm text-body">{r.body}</p>
            </div>
          ))}
        </div>
      </section>

      {/* System design */}
      <section className="mt-20">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <h2 className="display text-3xl sm:text-4xl">The gym floor: system design</h2>
          <Link href="/system-design" className="label-mono font-bold text-accent">
            All lessons →
          </Link>
        </div>
        <div className="mt-6 grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
          {SYSTEM_LESSONS.map((l) => (
            <Link key={l.slug} href={`/system-design/${l.slug}`} className="brut brut-hover flex flex-col p-5">
              <span className="brut-sm self-start px-2 py-0.5 text-xs font-bold text-ink" style={{ background: l.tint }}>
                {l.minutes} min
              </span>
              <h3 className="mt-3 text-lg font-extrabold text-ink">{l.title}</h3>
              <p className="mt-1 text-sm text-body">{l.summary}</p>
            </Link>
          ))}
        </div>
      </section>

      {/* All lifts */}
      <section id="lifts" className="mt-20 scroll-mt-24 pb-10">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <h2 className="display text-3xl sm:text-4xl">All lifts</h2>
          <span className="label-mono font-semibold text-muted">
            {live.length} live · {LIFTS.length - live.length} coming
          </span>
        </div>
        <div className="mt-6 grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
          {LIFTS.map((l) => (
            <LiftCard key={l.slug} lift={l} />
          ))}
        </div>
      </section>
    </div>
  );
}
