import { Suspense } from "react";
import { notFound } from "next/navigation";
import ProgramView from "@/components/labs/ProgramView";
import { PROGRAMS, getProgram } from "@/lib/programs";

export function generateStaticParams() {
  return PROGRAMS.map((p) => ({ program: p.slug }));
}

export async function generateMetadata({ params }) {
  const { program } = await params;
  const p = getProgram(program);
  return p ? { title: p.name, description: p.blurb } : {};
}

export default function ProgramPage({ params }) {
  return (
    <Suspense fallback={<Skeleton />}>
      <ProgramContent params={params} />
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

async function ProgramContent({ params }) {
  const { program } = await params;
  const p = getProgram(program);
  if (!p) notFound();
  return <ProgramView program={p} />;
}
