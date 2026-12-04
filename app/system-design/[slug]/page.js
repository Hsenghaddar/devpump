import { Suspense } from "react";
import { notFound } from "next/navigation";
import SystemSwitch from "@/components/labs/SystemSwitch";
import { SYSTEM_LESSONS, getSystemLesson } from "@/lib/systemDesign";

export function generateStaticParams() {
  return SYSTEM_LESSONS.map((l) => ({ slug: l.slug }));
}

export async function generateMetadata({ params }) {
  const { slug } = await params;
  const l = getSystemLesson(slug);
  return l ? { title: `${l.title} · System design`, description: l.summary } : {};
}

export default function Page({ params }) {
  return (
    <Suspense fallback={<div className="mx-auto max-w-6xl px-4 py-10" aria-busy="true" />}>
      <Lesson params={params} />
    </Suspense>
  );
}

async function Lesson({ params }) {
  const { slug } = await params;
  const l = getSystemLesson(slug);
  if (!l) notFound();
  return <SystemSwitch lesson={l} />;
}
