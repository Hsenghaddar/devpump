"use client";

import { Command } from "cmdk";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { LIFTS, CATEGORIES } from "@/lib/lifts";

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

  const groups = Object.entries(CATEGORIES)
    .map(([key, label]) => ({ label, items: LIFTS.filter((l) => l.category === key) }))
    .filter((g) => g.items.length);

  return (
    <Command.Dialog
      open={open}
      onOpenChange={setOpen}
      label="Search lifts"
      className="brut overflow-hidden"
    >
      <Command.Input
        placeholder="Search lifts… (jwt, regex, base64)"
        className="w-full border-b-2 border-ink bg-transparent px-4 py-3 text-sm text-ink outline-none placeholder:text-muted"
      />
      <Command.List className="thin-scroll max-h-80 overflow-y-auto p-2">
        <Command.Empty className="px-3 py-6 text-center text-sm text-muted">
          No lift found. More are coming soon.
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
      </Command.List>
    </Command.Dialog>
  );
}
