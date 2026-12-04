import CourseCard from "./CourseCard";

export default function ProgramView({ program }) {
  const live = program.courses.filter((c) => c.lessons.some((l) => l.status === "live"));
  const planned = program.courses.filter((c) => !c.lessons.some((l) => l.status === "live"));
  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
      <p className="label-mono font-semibold text-muted">Programs · {program.school}</p>
      <h1 className="display mt-3 text-5xl sm:text-6xl">
        {program.name.split(" ")[0]} <span className="hl-box">{program.name.split(" ").slice(1).join(" ")}</span>
      </h1>
      <p className="mt-5 max-w-2xl text-lg text-body">{program.blurb}</p>
      <p className="brut-sm mt-4 inline-block bg-[var(--cat-time)] px-3 py-1.5 text-sm font-medium text-ink">{program.disclaimer}</p>

      <h2 className="display mt-14 text-3xl">Courses with chapters</h2>
      <div className="mt-5 grid gap-5 sm:grid-cols-2">
        {live.map((c) => (
          <CourseCard key={c.slug} program={program} course={c} />
        ))}
      </div>

      <h2 className="display mt-14 text-3xl">Coming next</h2>
      <p className="mt-2 text-sm text-body">From the RHU 2026–2027 catalog. Chapters get added course by course.</p>
      <div className="mt-5 grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
        {planned.map((c) => (
          <CourseCard key={c.slug} program={program} course={c} />
        ))}
      </div>
    </div>
  );
}
