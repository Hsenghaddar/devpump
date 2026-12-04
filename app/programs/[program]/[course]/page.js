import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowRight, BookOpen } from "lucide-react";
import { PROGRAMS, getCourse, getProgram } from "@/lib/programs";
import { getLift } from "@/lib/lifts";

export function generateStaticParams() {
  return PROGRAMS.flatMap((p) => p.courses.filter((c) => c.lessons.some((l) => l.status === "live")).map((c) => ({ program: p.slug, course: c.slug })));
}

export async function generateMetadata({ params }) {
  const { program, course } = await params;
  const c = getCourse(program, course);
  return c ? { title: `${c.code} ${c.title}`, description: c.summary } : {};
}

export default function CoursePage({ params }) {
  return (
    <Suspense fallback={<Skeleton />}>
      <CourseContent params={params} />
    </Suspense>
  );
}

function Skeleton() {
  return (
    <div className="mx-auto max-w-6xl animate-pulse px-4 py-10 sm:px-6" aria-busy="true">
      <div className="h-4 w-48 rounded bg-ink/10" />
      <div className="mt-5 h-12 w-2/3 rounded bg-ink/10" />
      <div className="mt-4 h-5 w-1/2 rounded bg-ink/10" />
      <div className="brut mt-10 h-72" />
    </div>
  );
}

async function CourseContent({ params }) {
  const { program, course } = await params;
  const p = getProgram(program);
  const c = getCourse(program, course);
  if (!p || !c || !c.lessons.some((l) => l.status === "live")) notFound();
  const related = (c.relatedLifts ?? []).map(getLift).filter(Boolean);

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
      <nav className="label-mono mb-5 flex gap-1 font-semibold text-muted" aria-label="Breadcrumb">
        <Link href="/programs" className="hover:text-ink">
          Programs
        </Link>
        / <span className="text-ink">{c.code}</span>
      </nav>
      <span className="brut-sm label-mono inline-block px-2 py-0.5 font-bold text-ink" style={{ background: c.tint }}>
        {c.code} · {c.credits} credits · {c.term ?? "RHU"}
      </span>
      <h1 className="display mt-3 text-5xl sm:text-6xl">{c.title}</h1>
      <p className="mt-4 max-w-2xl text-lg text-body">{c.summary}</p>
      <p className="mt-2 text-sm font-semibold text-ink">Prerequisites: {c.prereqs.join(", ")}</p>

      <h2 className="display mt-12 text-3xl">Chapters</h2>
      <ol className="mt-5 space-y-4">
        {c.lessons.map((l) =>
          l.status === "live" ? (
            <li key={l.slug}>
              <Link href={`/programs/${p.slug}/${c.slug}/${l.slug}`} className="brut brut-hover flex flex-wrap items-center gap-4 p-5">
                <span className="brut-sm flex h-12 w-12 shrink-0 items-center justify-center font-mono text-xl font-black text-ink" style={{ background: c.tint }}>
                  {l.chapter}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-lg font-extrabold text-ink">{l.title}</span>
                  <span className="block text-sm text-body">{l.summary}</span>
                  <span className="mt-2 flex flex-wrap gap-1.5">
                    {l.parts?.map((part) => (
                      <span key={part} className="rounded border-[1.5px] border-ink/40 px-1.5 py-0.5 text-[11px] font-semibold text-ink">
                        {part}
                      </span>
                    ))}
                  </span>
                </span>
                <span className="label-mono flex items-center gap-1 font-bold text-accent">
                  {l.minutes} min <ArrowRight size={16} />
                </span>
              </Link>
            </li>
          ) : (
            <li key={l.slug} className="brut flex items-center gap-4 p-5 opacity-70">
              <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded border-2 border-dashed border-ink/50 font-mono text-xl font-black text-muted">
                {l.chapter}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block font-extrabold text-ink">{l.title}</span>
                <span className="block text-sm text-body">{l.summary}</span>
              </span>
              <span className="label-mono text-[10px] font-bold text-muted">soon</span>
            </li>
          )
        )}
      </ol>

      <div className="mt-12 grid gap-5 lg:grid-cols-2">
        <div className="brut p-5">
          <h2 className="label-mono font-bold text-ink">Catalog topics</h2>
          <ul className="mt-2 grid gap-1 text-sm text-body sm:grid-cols-2">
            {c.topics?.map((t) => (
              <li key={t}>· {t}</li>
            ))}
          </ul>
        </div>
        <div className="brut p-5">
          <h2 className="label-mono flex items-center gap-2 font-bold text-ink">
            <BookOpen size={14} /> Sources
          </h2>
          <ul className="mt-2 space-y-1 text-sm text-body">
            {c.sources?.map((s) => (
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
          {related.length > 0 && (
            <p className="mt-3 text-sm text-body">
              Related lift:{" "}
              {related.map((l) => (
                <Link key={l.slug} href={`/lifts/${l.slug}`} className="font-semibold text-accent underline underline-offset-2">
                  {l.name}
                </Link>
              ))}{" "}
              (JavaScript regex, a practical cousin of formal regular expressions).
            </p>
          )}
          <p className="mt-3 text-xs text-muted">{p.disclaimer}</p>
        </div>
      </div>
    </div>
  );
}
