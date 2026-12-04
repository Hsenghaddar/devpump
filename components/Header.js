"use client";

import Link from "next/link";
import { GraduationCap, Search } from "lucide-react";
import Logo from "./Logo";
import CommandPalette from "./CommandPalette";

/** Top bar: keyboard hints and a "runs locally" badge, like JellyKit's dashboard bar. */
export default function Header() {
  return (
    <header className="sticky top-0 z-40 border-b-2 border-ink bg-white">
      <div className="flex h-16 items-center gap-4 px-4 sm:px-6">
        <div className="lg:hidden">
          <Logo />
        </div>
        <div className="hidden items-center gap-4 text-sm text-ink md:flex">
          <span className="label-mono font-semibold">Dashboard</span>
          <span className="h-5 w-0.5 bg-ink/30" />
          <span className="flex items-center gap-1.5">
            <span className="kbd">Ctrl</span>
            <span className="kbd">K</span> search
          </span>
          <span className="flex items-center gap-1.5">
            <span className="kbd">←</span>
            <span className="kbd">→</span> step a lesson
          </span>
        </div>
        <div className="ml-auto flex items-center gap-2">
          <Link
            href="/programs"
            className="brut-sm brut-press flex items-center gap-1.5 bg-[var(--cat-text)] px-3 py-1.5 text-sm font-semibold text-ink lg:hidden"
          >
            <GraduationCap size={15} /> Programs
          </Link>
          <button
            onClick={() => window.dispatchEvent(new Event("devpump:search"))}
            className="brut-sm brut-press flex items-center gap-2 bg-white px-3 py-1.5 text-sm font-semibold text-ink lg:hidden"
            aria-label="Search lifts"
          >
            <Search size={15} /> Search
          </button>
          <span className="brut-sm label-mono hidden items-center gap-1.5 bg-[#7fd3a4] px-2.5 py-1 font-bold text-ink sm:flex">
            <span className="h-2 w-2 rounded-full border border-ink bg-white" /> Local
          </span>
        </div>
      </div>
      <CommandPalette />
    </header>
  );
}
