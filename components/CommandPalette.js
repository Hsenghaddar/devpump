"use client";

import { Command } from "cmdk";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { GraduationCap, Network } from "lucide-react";
import { LIFTS, CATEGORIES } from "@/lib/lifts";
import { PROGRAMS, liveLessons } from "@/lib/programs";
import { SYSTEM_LESSONS } from "@/lib/systemDesign";

export default function CommandPalette() {
  const [open, setOpen] = useState(false);
  const router = useRouter();

  useEffect(() => {
    const onKey = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen((o) => !o);
      }
    };
    const onOpen = () => setOpen(true);
    window.addEventListener("keydown", onKey);
    window.addEventListener("devpump:search", onOpen);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("devpump:search", onOpen);
    };
  }, []);

  const go = (slug) => {
    setOpen(false);
    router.push(`/lifts/${slug}`);
  };
  const goHref = (href) => {
    setOpen(false);
    router.push(href);
  };
  const chapters = liveLessons();
  const courses = PROGRAMS.flatMap((p) =>
    p.courses.filter((c) => c.lessons.some((l) => l.status === "live")).map((c) => ({ ...c, href: `/programs/${p.slug}/${c.slug}` }))
  );

  const groups = Object.entries(CATEGORIES)
    .map(([key, label]) => ({ label, items: LIFTS.filter((l) => l.category === key) }))
    .filter((g) => g.items.length);

  return (
    <Command.Dialog
      open={open}
      onOpenChange={setOpen}
      label="Search lifts and courses"
      className="brut overflow-hidden"
    >
      <Command.Input
        placeholder="Search lifts and courses… (jwt, cosc 421, paging)"
        className="w-full border-b-2 border-ink bg-transparent px-4 py-3 text-sm text-ink outline-none placeholder:text-muted"
      />
      <Command.List className="thin-scroll max-h-80 overflow-y-auto p-2">
        <Command.Empty className="px-3 py-6 text-center text-sm text-muted">
          Nothing found. More lifts and chapters are coming.
        </Command.Empty>
        {groups.map((g) => (
          <Command.Group key={g.label} heading={g.label}>
            {g.items.map((l) => (
              <Command.Item
                key={l.slug}
                value={`${l.name} ${l.keywords.join(" ")}`}
                disabled={l.status !== "live"}
                onSelect={() => go(l.slug)}
                className="flex cursor-pointer items-center gap-3 rounded-lg px-3 py-2 text-sm text-muted"
              >
                <l.icon size={16} strokeWidth={1.8} className="text-accent" />
                <span className="flex-1">{l.name}</span>
                {l.status !== "live" && (
                  <span className="rounded border border-line px-1.5 py-0.5 text-[10px] uppercase">soon</span>
                )}
              </Command.Item>
            ))}
          </Command.Group>
        ))}
        <Command.Group heading="System design">
          {SYSTEM_LESSONS.map((l) => (
            <Command.Item
              key={l.slug}
              value={`system design ${l.title} ${l.parts.join(" ")}`}
              onSelect={() => goHref(`/system-design/${l.slug}`)}
              className="flex cursor-pointer items-center gap-3 rounded-lg px-3 py-2 text-sm text-muted"
            >
              <Network size={16} strokeWidth={1.8} className="text-accent" />
              <span className="flex-1">{l.title}</span>
            </Command.Item>
          ))}
        </Command.Group>
        <Command.Group heading="RHU courses">
          {courses.map((c) => (
            <Command.Item
              key={c.slug}
              value={`${c.code} ${c.code.replace(" ", "")} ${c.title} ${(c.topics ?? []).join(" ")}`}
              onSelect={() => goHref(c.href)}
              className="flex cursor-pointer items-center gap-3 rounded-lg px-3 py-2 text-sm text-muted"
            >
              <GraduationCap size={16} strokeWidth={1.8} className="text-accent" />
              <span className="flex-1">
                {c.code} · {c.title}
              </span>
            </Command.Item>
          ))}
          {chapters.map((l) => (
            <Command.Item
              key={l.href}
              value={`${l.course.code} ${l.course.code.replace(" ", "")} ${l.lesson.title} ${(l.lesson.parts ?? []).join(" ")}`}
              onSelect={() => goHref(l.href)}
              className="flex cursor-pointer items-center gap-3 rounded-lg px-3 py-2 text-sm text-muted"
            >
              <span className="w-4 text-center font-mono text-xs font-bold text-accent">{l.lesson.chapter}</span>
              <span className="flex-1">{l.lesson.title}</span>
              <span className="font-mono text-[11px]">{l.course.code}</span>
            </Command.Item>
          ))}
        </Command.Group>
      </Command.List>
    </Command.Dialog>
  );
}
