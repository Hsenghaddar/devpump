import Link from "next/link";
import { ArrowRight } from "lucide-react";

export default function CourseCard({ program, course }) {
  const live = course.lessons.filter((l) => l.status === "live").length;
  const inner = (
    <div className={`brut flex h-full flex-col p-5 ${live ? "brut-hover" : ""}`}>
      <div className="flex items-start justify-between gap-2">
        <span className="brut-sm label-mono px-2 py-0.5 font-bold text-ink" style={{ background: course.tint }}>
          {course.code}
        </span>
        {live ? (
          <span className="label-mono rounded border-2 border-ink bg-[#7fd3a4] px-1.5 py-0.5 text-[10px] font-bold text-ink">
            {live} {live === 1 ? "chapter" : "chapters"} live
          </span>
        ) : (
          <span className="label-mono rounded border-2 border-ink/40 px-1.5 py-0.5 text-[10px] font-bold text-muted">planned</span>
        )}
      </div>
      <h3 className="mt-3 text-lg font-extrabold leading-tight text-ink">{course.title}</h3>
      <p className="mt-1 text-sm text-body">{course.summary}</p>
      {!live && course.planned && (
        <p className="mt-3 border-t-2 border-dashed border-ink/25 pt-2 text-xs text-body">
          <span className="font-bold text-ink">Planned:</span> {course.planned}
        </p>
      )}
      {live > 0 && (
        <span className="mt-auto inline-flex items-center gap-1 pt-4 text-sm font-bold text-accent">
          Open course <ArrowRight size={15} />
        </span>
      )}
    </div>
  );
  return live ? (
    <Link href={`/programs/${program.slug}/${course.slug}`} className="block h-full">
      {inner}
    </Link>
  ) : (
    inner
  );
}
