import { Suspense } from "react";
import { notFound } from "next/navigation";
import LabSwitch from "@/components/labs/LabSwitch";
import { getLesson, getProgram, liveLessons } from "@/lib/programs";

export function generateStaticParams() {
  return liveLessons().map((l) => ({ program: l.program, course: l.course.slug, lesson: l.lesson.slug }));
}

export async function generateMetadata({ params }) {
  const { program, course, lesson } = await params;
  const found = getLesson(program, course, lesson);
  return found ? { title: `${found.lesson.title} · ${found.course.code}`, description: found.lesson.summary } : {};
}

export default function LessonPage({ params }) {
  return (
    <Suspense fallback={<Skeleton />}>
      <LessonContent params={params} />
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

async function LessonContent({ params }) {
  const { program, course, lesson } = await params;
  const p = getProgram(program);
  const found = getLesson(program, course, lesson);
  if (!p || !found) notFound();
  return <LabSwitch program={p} course={found.course} lesson={found.lesson} />;
}
