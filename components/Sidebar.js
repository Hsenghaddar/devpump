"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { ChevronRight, GraduationCap, Home, Network, Search } from "lucide-react";
import { CATEGORIES, CATEGORY_STYLE, LIFTS } from "@/lib/lifts";
import Logo from "./Logo";
import { PROGRAMS } from "@/lib/programs";

const courses = PROGRAMS[0].courses.filter((c) => c.lessons.some((l) => l.status === "live"));

/** JellyKit-style left rail: search, home, and every lift grouped by category. */
export default function Sidebar() {
  const pathname = usePathname();
  const current = LIFTS.find((l) => pathname === `/lifts/${l.slug}`);
  const [openCats, setOpenCats] = useState(() => new Set(current ? [current.category] : ["security"]));
  const toggle = (k) =>
    setOpenCats((s) => {
      const n = new Set(s);
      if (n.has(k)) n.delete(k);
      else n.add(k);
      return n;
    });

  return (
    <aside className="sticky top-0 hidden h-screen w-64 shrink-0 flex-col border-r-2 border-ink bg-white lg:flex">
      <div className="flex h-16 items-center border-b-2 border-ink px-4">
        <Logo />
      </div>
      <div className="thin-scroll flex-1 overflow-y-auto p-3">
        <button
          onClick={() => window.dispatchEvent(new Event("devpump:search"))}
          className="brut-sm brut-press flex w-full items-center gap-2 bg-white px-3 py-2 text-sm font-medium text-ink"
        >
          <Search size={16} /> <span className="flex-1 text-left">Search lifts</span>
          <span className="kbd">Ctrl K</span>
        </button>

        <nav className="mt-4 space-y-1">
          <Link
            href="/"
            className={`flex items-center gap-2.5 rounded-md px-3 py-2 text-sm font-semibold ${
              pathname === "/" ? "bg-ink text-white" : "text-ink hover:bg-ink/10"
            }`}
          >
            <Home size={17} /> Home
          </Link>
          <Link
            href="/programs"
            className={`flex items-center gap-2.5 rounded-md px-3 py-2 text-sm font-semibold ${
              pathname.startsWith("/programs") ? "bg-ink text-white" : "text-ink hover:bg-ink/10"
            }`}
          >
            <GraduationCap size={17} /> Programs
            <span className="label-mono ml-auto rounded border border-current px-1 text-[9px]">RHU</span>
          </Link>
          <Link
            href="/system-design"
            className={`flex items-center gap-2.5 rounded-md px-3 py-2 text-sm font-semibold ${
              pathname.startsWith("/system-design") ? "bg-ink text-white" : "text-ink hover:bg-ink/10"
            }`}
          >
            <Network size={17} /> System design
          </Link>
        </nav>

        <div className="label-mono mt-6 px-3 font-semibold text-muted">RHU courses</div>
        <div className="mt-2 space-y-1">
          {courses.map((c) => {
            const href = `/programs/rhu/${c.slug}`;
            const on = pathname.startsWith(href);
            return (
              <div key={c.slug}>
                <Link href={href} className={`flex items-center gap-2.5 rounded-md px-3 py-2 text-sm font-semibold ${on ? "bg-ink/10 text-ink" : "text-ink hover:bg-ink/10"}`}>
                  <span className="brut-sm px-1 font-mono text-[10px] font-bold" style={{ background: c.tint }}>
                    {c.code.split(" ")[1]}
                  </span>
                  <span className="flex-1 truncate">{c.title}</span>
                </Link>
                {on && (
                  <div className="mb-1 ml-6 border-l-2 border-ink/20 pl-3">
                    {c.lessons
                      .filter((l) => l.status === "live")
                      .map((l) => (
                        <Link
                          key={l.slug}
                          href={`${href}/${l.slug}`}
                          className={`block rounded px-2 py-1.5 text-sm ${pathname === `${href}/${l.slug}` ? "bg-accent font-semibold text-white" : "text-ink hover:bg-ink/10"}`}
                        >
                          {l.chapter}. {l.title}
                        </Link>
                      ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>

        <div className="label-mono mt-6 px-3 font-semibold text-muted">Lifts</div>
        <div className="mt-2 space-y-1">
          {Object.entries(CATEGORIES).map(([key, label]) => {
            const items = LIFTS.filter((l) => l.category === key);
            if (!items.length) return null;
            const { tint, Icon } = CATEGORY_STYLE[key];
            const open = openCats.has(key);
            return (
              <div key={key}>
                <button
                  onClick={() => toggle(key)}
                  className="flex w-full items-center gap-2.5 rounded-md px-3 py-2 text-sm font-semibold text-ink hover:bg-ink/10"
                >
                  <span className="flex h-6 w-6 items-center justify-center rounded border-[1.5px] border-ink" style={{ background: tint }}>
                    <Icon size={14} strokeWidth={2.2} />
                  </span>
                  <span className="flex-1 text-left">{label}</span>
                  <span className="font-mono text-xs text-muted">{items.length}</span>
                  <ChevronRight size={15} className={`transition-transform ${open ? "rotate-90" : ""}`} />
                </button>
                {open && (
                  <div className="mb-1 ml-6 border-l-2 border-ink/20 pl-3">
                    {items.map((l) =>
                      l.status === "live" ? (
                        <Link
                          key={l.slug}
                          href={`/lifts/${l.slug}`}
                          className={`block rounded px-2 py-1.5 text-sm ${
                            current?.slug === l.slug ? "bg-accent font-semibold text-white" : "text-ink hover:bg-ink/10"
                          }`}
                        >
                          {l.name}
                        </Link>
                      ) : (
                        <span key={l.slug} className="flex items-center gap-2 px-2 py-1.5 text-sm text-muted">
                          {l.name}
                          <span className="label-mono ml-auto text-[9px]">soon</span>
                        </span>
                      )
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
      <div className="border-t-2 border-ink p-3 text-xs text-muted">
        Everything runs in your browser. Nothing is uploaded.
      </div>
    </aside>
  );
}
