"use client";

import { useMemo, useState } from "react";
import { BookOpen, Cpu, HardDrive, MapPin } from "lucide-react";
import LabShell, { LabPanel } from "@/components/labs/LabShell";
import { DEFAULT_TABLE, PAGE_SIZES, UNITS, VA_BITS, bin, hex, parseAddress, translate } from "./paging";
import { allocate, parseSizes, relocate } from "./memory";

const STRATEGIES = { first: "First fit", best: "Best fit", worst: "Worst fit" };
const ADDRESS_PRESETS = [
  ["0x0A35", "the example"],
  ["0x0BFF", "last on page 2"],
  ["0x0C00", "first on page 3"],
  ["0x1400", "page 5 (invalid)"],
  ["0xZZ", "bad input"],
];
const SEGMENTS = [
  { name: "code", base: 1400, limit: 1000 },
  { name: "data", base: 6300, limit: 400 },
  { name: "stack", base: 4300, limit: 1100 },
];
const COLORS = ["#7cc4ea", "#bd9fe0", "#f2c35e", "#7fd3c7", "#f4a3a3", "#9db8d2"];

/* ---------- visuals ---------- */

/** Memory map of holes after allocation: used part shaded per request. */
function HoleMap({ holes, result, highlight }) {
  const total = holes.reduce((a, b) => a + b, 0);
  // Recover what each hole holds from the step log.
  const used = holes.map(() => []);
  result?.steps.forEach((s, k) => s.hole !== null && used[s.hole].push({ size: s.request, k }));
  return (
    <div className="space-y-2">
      <div className="flex h-14 w-full overflow-hidden rounded-md border-2 border-ink bg-white" role="img" aria-label="Free holes in memory">
        {holes.map((h, i) => (
          <div key={i} className={`relative flex h-full border-r-2 border-ink last:border-r-0 ${highlight === i ? "ring-4 ring-inset ring-accent" : ""}`} style={{ width: `${(h / total) * 100}%` }}>
            {used[i].map((u) => (
              <div key={u.k} className="flex h-full items-center justify-center border-r border-ink/40 text-[10px] font-bold text-ink" style={{ width: `${(u.size / h) * 100}%`, background: COLORS[u.k % COLORS.length] }}>
                {u.size}
              </div>
            ))}
            <div className="flex flex-1 items-center justify-center text-[10px] font-semibold text-muted">
              {h - used[i].reduce((a, b) => a + b.size, 0) || ""}
            </div>
          </div>
        ))}
      </div>
      <div className="flex justify-between font-mono text-[10px] text-muted">
        {holes.map((h, i) => (
          <span key={i}>
            hole {i}: {h}
          </span>
        ))}
      </div>
    </div>
  );
}

function BaseLimit({ base, limit, logical }) {
  const r = relocate(base, limit, logical);
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2 font-mono text-sm">
        <span className="brut-sm bg-white px-2 py-1 font-bold">CPU: {logical}</span>
        <span>→</span>
        <span className={`brut-sm px-2 py-1 font-bold ${r.ok ? "bg-[#7fd3a4]" : "bg-[#f4a3a3]"}`}>
          {logical} {"<"} limit {limit}? {r.ok ? "yes" : "no"}
        </span>
        <span>→</span>
        {r.ok ? (
          <span className="brut-sm bg-[var(--cat-security)] px-2 py-1 font-bold">
            + base {base} = {r.physical}
          </span>
        ) : (
          <span className="brut-sm bg-[#f4a3a3] px-2 py-1 font-bold">trap to the OS: addressing error</span>
        )}
      </div>
      <div className="relative h-10 w-full rounded-md border-2 border-ink bg-white">
        <div className="absolute inset-y-0 border-x-2 border-ink bg-[var(--cat-security)]" style={{ left: `${(base / 20000) * 100}%`, width: `${(limit / 20000) * 100}%` }} />
        {r.ok && <div className="absolute inset-y-0 w-1 bg-ink" style={{ left: `${(r.physical / 20000) * 100}%` }} />}
      </div>
      <div className="flex justify-between font-mono text-[10px] text-muted">
        <span>0</span>
        <span>base {base}</span>
        <span>base + limit {base + limit}</span>
        <span>20000</span>
      </div>
    </div>
  );
}

function SegmentTable({ seg, offset }) {
  return (
    <table className="w-full border-collapse text-left font-mono text-sm">
      <thead>
        <tr>
          {["segment", "base", "limit"].map((h) => (
            <th key={h} className="border-2 border-ink bg-panel-2 px-3 py-1.5">
              {h}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {SEGMENTS.map((s, i) => (
          <tr key={s.name} className={i === seg ? "bg-[var(--cat-security)] font-bold" : ""}>
            <td className="border-2 border-ink px-3 py-1.5">
              {i} ({s.name})
            </td>
            <td className="border-2 border-ink px-3 py-1.5">{s.base}</td>
            <td className="border-2 border-ink px-3 py-1.5">{s.limit}</td>
          </tr>
        ))}
      </tbody>
      <tfoot>
        <tr>
          <td colSpan={3} className="pt-2 font-sans text-sm text-body">
            {"<"}
            {seg}, {offset}{">"}: {offset} {"<"} {SEGMENTS[seg].limit}, so physical = {SEGMENTS[seg].base} + {offset} = <strong>{SEGMENTS[seg].base + offset}</strong>
          </td>
        </tr>
      </tfoot>
    </table>
  );
}

/** The virtual address as coloured bits: page number | offset. */
function AddressBits({ t, show = "split" }) {
  const bits = bin(t.address, VA_BITS);
  return (
    <div className="flex flex-wrap items-end gap-0.5 font-mono" aria-label={`Address bits ${bits}`}>
      {[...bits].map((b, i) => {
        const inVpn = i < t.vpnBits;
        const color = show === "plain" ? "bg-white" : inVpn ? "bg-[var(--cat-text)]" : "bg-[var(--cat-time)]";
        return (
          <span key={i} className={`flex h-9 w-6 items-center justify-center rounded border-2 border-ink text-sm font-bold text-ink ${color} ${i === t.vpnBits && show !== "plain" ? "ml-2" : ""}`}>
            {b}
          </span>
        );
      })}
    </div>
  );
}

function PageTable({ table, vpn, outcome }) {
  return (
    <table className="w-full border-collapse text-left font-mono text-sm">
      <thead>
        <tr>
          {["page", "frame", "valid", "present"].map((h) => (
            <th key={h} className="border-2 border-ink bg-panel-2 px-2 py-1">
              {h}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {table.map((e) => {
          const hot = e.page === vpn;
          const bg = hot ? (outcome === "hit" ? "bg-[#7fd3a4]" : outcome === "page-fault" ? "bg-[var(--cat-time)]" : "bg-[#f4a3a3]") : "";
          return (
            <tr key={e.page} className={`${bg} ${hot ? "font-bold" : ""}`}>
              <td className="border-2 border-ink px-2 py-1">{e.page}</td>
              <td className="border-2 border-ink px-2 py-1">{e.valid ? e.frame : "—"}</td>
              <td className="border-2 border-ink px-2 py-1">{e.valid ? "1" : "0"}</td>
              <td className="border-2 border-ink px-2 py-1">{e.valid ? (e.present ? "1" : "0") : "—"}</td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}

function Translation({ t, table, stage }) {
  return (
    <div className="space-y-4">
      <div>
        <div className="label-mono mb-1 font-bold text-ink">
          virtual address {hex(t.address)} ({t.address} {t.unitBytes === 1 ? "bytes" : "words"})
        </div>
        <AddressBits t={t} show={stage === 0 ? "plain" : "split"} />
        {stage > 0 && (
          <div className="mt-1 flex gap-4 font-mono text-xs font-bold">
            <span className="text-purple">page = {t.vpn} ({t.vpnBits} bits)</span>
            <span className="text-warn">offset = {hex(t.offset, 3)} ({t.offsetBits} bits)</span>
          </div>
        )}
      </div>
      {stage > 1 && <PageTable table={table} vpn={t.vpn} outcome={stage > 2 ? t.outcome : null} />}
      {stage > 3 && t.outcome === "hit" && (
        <div className="brut-sm bg-[#7fd3a4] px-3 py-2 font-mono text-sm font-bold text-ink">
          physical = frame {t.entry.frame} × {t.unitsPerPage} + {t.offset} = {t.physical} = {hex(t.physical)}
        </div>
      )}
    </div>
  );
}

/* ---------- lesson ---------- */

function buildChapter({ t, table, holes, requests, results }) {
  const steps = [];
  const worlds = [];
  const meta = [];
  const starts = {};
  const push = (part, world, chip, step) => {
    if (starts[part] === undefined) starts[part] = steps.length;
    steps.push(step);
    worlds.push(world);
    meta.push({ part, ...chip });
  };

  /* 1: addresses */
  push("1 · Addresses", <BaseLimit base={14000} limit={3000} logical={1200} />, {}, {
    label: "Two addresses",
    tag: "problem",
    title: "The program's address is not the RAM address",
    body: (
      <p>
        Every program is written as if its memory starts at 0. Those are <strong>logical</strong> (virtual) addresses. RAM is shared by many
        processes, so the hardware's memory-management unit (MMU) maps each logical address to a <strong>physical</strong> one on every access.
      </p>
    ),
    keyIdea: "The CPU only ever sees logical addresses. The MMU does the translation in hardware.",
    changes: ["Logical address: generated by the CPU", "Physical address: what RAM sees"],
  });

  /* 2: base & limit */
  push("2 · Base & limit", <BaseLimit base={14000} limit={3000} logical={1200} />, { where: "base 14000" }, {
    label: "Relocation",
    tag: "concept",
    title: "Base and limit: relocate and protect",
    body: "The simplest MMU has two registers. Limit = how big the process is; base = where it starts in RAM. Check logical < limit, then add base.",
    changes: ["1200 < 3000, so the access is allowed", "1200 + 14000 = 15200"],
  });
  push("2 · Base & limit", <BaseLimit base={14000} limit={3000} logical={3500} />, { where: "trap" }, {
    label: "Protection",
    tag: "watch out",
    title: "Out of bounds: the hardware traps",
    body: "3500 is past the limit, so the MMU never touches RAM. It traps to the OS, which usually kills the process. This is how one program is kept out of another's memory.",
    changes: ["3500 ≥ 3000, so the access is refused", "Trap to the OS"],
  });

  /* 3: allocation */
  push("3 · Allocation", <HoleMap holes={holes} />, {}, {
    label: "Holes",
    tag: "concept",
    title: "Contiguous allocation: fit each process into one hole",
    body: `Free memory is a list of holes: ${holes.join(", ")}. Requests arrive in order: ${requests.join(", ")}. Each needs one contiguous block. Which hole should we pick?`,
    changes: ["First fit: first hole big enough", "Best fit: smallest hole big enough", "Worst fit: largest hole"],
  });
  Object.entries(STRATEGIES).forEach(([k, name]) => {
    const r = results[k];
    push("3 · Allocation", <HoleMap holes={holes} result={r} />, { where: name, free: r.totalFree }, {
      label: name,
      tag: r.failed.length ? "watch out" : "try it",
      title: `${name}: ${r.failed.length ? `${r.failed.join(", ")} can't be placed` : "everything fits"}`,
      body: r.steps.map((s) => (s.hole === null ? `${s.request} → no hole is big enough` : `${s.request} → hole ${s.hole}`)).join(" · "),
      changes: [`Free left: ${r.free.join(", ")}`, `Largest free hole: ${r.largest}`],
    });
  });

  /* 4: fragmentation */
  const worst = Object.entries(results).find(([, r]) => r.failed.length);
  push("4 · Fragmentation", <HoleMap holes={holes} result={(worst ?? ["first", results.first])[1]} />, {}, {
    label: "External",
    tag: "watch out",
    title: "External fragmentation: enough memory, wrong shape",
    body: worst
      ? `With ${STRATEGIES[worst[0]]}, ${worst[1].failed[0]} failed even though ${worst[1].totalFree} units are free in total. The free space is split into pieces that are each too small.`
      : "Here every strategy managed. Try requests that add up to less than the free total but don't fit any single hole.",
    keyIdea: "Compaction or paging fixes external fragmentation: paging lets a process use frames that aren't next to each other.",
    changes: ["External: free space is scattered", "Internal: a block is bigger than what was asked (wasted inside)"],
  });

  /* 5: segmentation */
  push("5 · Segmentation", <SegmentTable seg={2} offset={53} />, { where: "<2, 53>" }, {
    label: "Segments",
    tag: "concept",
    title: "Segmentation: one base/limit pair per logical part",
    body: "Split the program the way programmers think: code, data, stack. An address is <segment, offset>. Each segment has its own base and limit in a segment table, so the parts can live anywhere in RAM.",
    changes: ["<2, 53>: stack segment", "53 < 1100, so physical = 4300 + 53 = 4353"],
  });

  /* 6: paging on the learner's input */
  if (t.ok) {
    push("6 · Paging", <Translation t={t} table={table} stage={0} />, { where: hex(t.address) }, {
      label: "Pages",
      tag: "concept",
      title: "Paging: fixed-size pages map to fixed-size frames",
      body: `Cut the logical address space into pages of ${t.unitsPerPage} ${t.unitBytes === 1 ? "bytes" : "words"}, and RAM into frames of the same size. Any page can go in any frame, which ends external fragmentation.`,
      changes: [`Page size: ${t.unitsPerPage} ${t.unitBytes === 1 ? "bytes" : `words (${t.unitsPerPage * t.unitBytes} bytes)`}`, `Your address: ${hex(t.address)}`],
    });
    push("6 · Paging", <Translation t={t} table={table} stage={1} />, { where: `page ${t.vpn}` }, {
      label: "Split",
      tag: "try it",
      title: `Split: offset bits = log₂(${t.unitsPerPage}) = ${t.offsetBits}`,
      body: `The low ${t.offsetBits} bits are the offset inside the page; the high ${t.vpnBits} bits are the page number. No arithmetic needed, just a cut.`,
      keyIdea: t.unitBytes === 1 ? "Byte addressing: offset bits = log₂(page size in bytes)." : "Word addressing: count words, not bytes. 1 KiB = 256 four-byte words = 8 offset bits.",
      changes: [`page number = ${t.vpn}`, `offset = ${hex(t.offset, 3)}`],
    });
    push("6 · Paging", <Translation t={t} table={table} stage={2} />, { where: `page ${t.vpn}` }, {
      label: "Look up",
      tag: "try it",
      title: `Look up page ${t.vpn} in the page table`,
      body: "The page table is indexed by page number. Each entry holds a frame number plus status bits: valid (the page belongs to this process) and present (it's in RAM right now).",
      changes: [t.entry ? `Entry ${t.vpn}: frame ${t.entry.frame}, valid ${t.entry.valid ? 1 : 0}, present ${t.entry.present ? 1 : 0}` : `No entry for page ${t.vpn}`],
    });
    push("6 · Paging", <Translation t={t} table={table} stage={4} />, { where: t.outcome === "hit" ? hex(t.physical) : t.outcome }, {
      label: t.outcome === "hit" ? "Physical" : "Fault",
      tag: t.outcome === "hit" ? "try it" : "watch out",
      title:
        t.outcome === "hit"
          ? `Physical address ${hex(t.physical)}`
          : t.outcome === "page-fault"
            ? "Valid but not present: page fault"
            : "Invalid page: addressing error",
      body:
        t.outcome === "hit"
          ? `Replace the page number with frame ${t.entry.frame} and keep the offset: ${t.entry.frame} × ${t.unitsPerPage} + ${t.offset} = ${t.physical}.`
          : t.outcome === "page-fault"
            ? "The page is part of the process but lives on disk. The OS loads it into a free frame, updates the table and retries the instruction. That's the next chapter: Virtual Memory."
            : "This page isn't part of the process at all. The OS treats it as an illegal access (a segmentation fault), not something to load.",
      changes: [t.outcome === "hit" ? "Offset is unchanged" : t.outcome === "page-fault" ? "OS loads the page, then retries" : "Process is signalled or killed"],
    });
  }

  push("Recap", <HoleMap holes={holes} result={results.best} />, {}, {
    label: "Recap",
    tag: "recap",
    title: "Chapter recap: Memory Management",
    body: (
      <ol className="list-decimal space-y-1 pl-5">
        <li>The MMU maps logical addresses to physical ones on every access.</li>
        <li>Base and limit relocate a process and protect everyone else.</li>
        <li>Contiguous allocation (first, best, worst fit) suffers external fragmentation.</li>
        <li>Segmentation gives each logical part its own base and limit.</li>
        <li>Paging splits an address into page number and offset, and looks the page up.</li>
      </ol>
    ),
    changes: ["Next chapter: Virtual Memory"],
  });

  const chips = (i) => {
    const m = meta[i];
    return [
      { Icon: BookOpen, label: "Part", value: m.part, highlight: true },
      { Icon: MapPin, label: "Where", value: m.where ?? null },
      { Icon: HardDrive, label: "Free left", value: m.free === undefined ? null : String(m.free) },
      { Icon: Cpu, label: "Offset bits", value: t.ok && m.part === "6 · Paging" ? String(t.offsetBits) : null },
    ];
  };

  return {
    lesson: {
      crumb: "COSC 451 / Chapter 5",
      title: "Memory Management",
      subtitle: "From base and limit to paging, with your own numbers.",
      minutes: 16,
      level: "Core",
      legend: [
        { color: "#bd9fe0", label: "page number" },
        { color: "#f2c35e", label: "offset / fault" },
        { color: "#7fd3a4", label: "hit" },
        { color: "#f4a3a3", label: "invalid" },
      ],
      learn: [
        { text: "Logical vs physical addresses", step: 0 },
        { text: "Relocate and protect with base and limit", step: starts["2 · Base & limit"] },
        { text: "Compare first, best and worst fit", step: starts["3 · Allocation"] + 1 },
        { text: "Spot external fragmentation", step: starts["4 · Fragmentation"] },
        { text: "Translate an address with a page table", step: starts["6 · Paging"] ?? starts["Recap"] },
      ],
      world: (i) => worlds[i],
    },
    steps: steps.map((s, i) => ({ ...s, chips: chips(i) })),
  };
}

/* ---------- lab ---------- */

export default function MemoryManagementLab({ program, course, lesson }) {
  const [addressText, setAddressText] = useState("0x0A35");
  const [pageBytes, setPageBytes] = useState(1024);
  const [unit, setUnit] = useState("byte");
  const [table, setTable] = useState(DEFAULT_TABLE);
  const [holesText, setHolesText] = useState("120, 480, 210, 300, 590");
  const [reqText, setReqText] = useState("200, 410, 110, 430");
  const [guess, setGuess] = useState({ key: null, text: "" });

  const t = useMemo(() => translate({ addressText, pageBytes, unit, table }), [addressText, pageBytes, unit, table]);
  const alloc = useMemo(() => {
    const h = parseSizes(holesText);
    const r = parseSizes(reqText);
    const results = h.ok && r.ok ? Object.fromEntries(Object.keys(STRATEGIES).map((k) => [k, allocate(k, h.values, r.values)])) : null;
    return { holes: h, reqs: r, results };
  }, [holesText, reqText]);
  const { holes, reqs, results } = alloc;
  const allocOk = holes.ok && reqs.ok;
  const key = `${addressText}|${pageBytes}|${unit}|${JSON.stringify(table)}`;
  const guessText = guess.key === key ? guess.text : "";
  const guessed = parseAddress(guessText);
  const built = useMemo(
    () => (alloc.results && t.ok ? buildChapter({ t, table, holes: alloc.holes.values, requests: alloc.reqs.values, results: alloc.results }) : null),
    [t, table, alloc]
  );
  const reason = !t.ok ? `Fix the address first: ${t.error}` : !holes.ok ? `Fix the holes: ${holes.error}` : !reqs.ok ? `Fix the requests: ${reqs.error}` : null;
  const setEntry = (page, patch) => setTable((tb) => tb.map((e) => (e.page === page ? { ...e, ...patch } : e)));

  return (
    <LabShell program={program} course={course} lesson={lesson} built={built} disabledReason={reason} resetKey={`${key}|${holesText}|${reqText}`}>
      <div className="grid gap-5 lg:grid-cols-2">
        <LabPanel title="Paging: translate an address">
          <div className="grid gap-3 sm:grid-cols-3">
            <label className="text-sm font-semibold text-ink sm:col-span-3">
              Virtual address ({VA_BITS}-bit, hex, decimal or 0b…)
              <input
                value={addressText}
                onChange={(e) => setAddressText(e.target.value)}
                spellCheck={false}
                className="mt-1 w-full rounded-md border-2 border-ink bg-white px-3 py-2 font-mono text-lg outline-none focus:ring-4 focus:ring-accent-bright/30"
              />
            </label>
            <label className="text-sm font-semibold text-ink">
              Page size
              <select value={pageBytes} onChange={(e) => setPageBytes(Number(e.target.value))} className="mt-1 w-full rounded-md border-2 border-ink bg-white px-2 py-2 font-mono">
                {PAGE_SIZES.map((p) => (
                  <option key={p} value={p}>
                    {p >= 1024 ? `${p / 1024} KiB` : `${p} B`}
                  </option>
                ))}
              </select>
            </label>
            <fieldset className="text-sm font-semibold text-ink sm:col-span-2">
              <legend>Addressing unit</legend>
              <div className="mt-1 flex gap-2">
                {Object.keys(UNITS).map((u) => (
                  <button key={u} onClick={() => setUnit(u)} aria-pressed={unit === u} className={`brut-sm brut-press flex-1 px-3 py-1.5 text-sm font-bold ${unit === u ? "bg-ink text-white" : "bg-white text-ink"}`}>
                    {u === "byte" ? "Byte" : "Word (4 B)"}
                  </button>
                ))}
              </div>
            </fieldset>
          </div>
          <div className="mt-3 flex flex-wrap gap-1.5">
            {ADDRESS_PRESETS.map(([a, l]) => (
              <button key={a} onClick={() => setAddressText(a)} title={l} className={`brut-sm brut-press px-2 py-0.5 font-mono text-xs font-bold ${a === addressText ? "bg-ink text-white" : "bg-white text-ink"}`}>
                {a}
              </button>
            ))}
          </div>
          <div className="mt-4 overflow-x-auto">
            <table className="w-full border-collapse text-left font-mono text-sm">
              <caption className="label-mono mb-1 text-left font-bold text-ink">Page table (edit it)</caption>
              <thead>
                <tr>
                  {["page", "frame", "valid", "present"].map((h) => (
                    <th key={h} className="border-2 border-ink bg-panel-2 px-2 py-1">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {table.map((e) => (
                  <tr key={e.page} className={t.ok && t.vpn === e.page ? "bg-[var(--cat-security)]" : ""}>
                    <td className="border-2 border-ink px-2 py-1 font-bold">{e.page}</td>
                    <td className="border-2 border-ink px-1 py-0.5">
                      <input
                        type="number"
                        min={0}
                        max={63}
                        value={e.frame}
                        aria-label={`Frame for page ${e.page}`}
                        onChange={(ev) => setEntry(e.page, { frame: Math.max(0, Math.min(63, Number(ev.target.value) || 0)) })}
                        className="w-16 rounded border border-ink bg-white px-1 py-0.5"
                      />
                    </td>
                    <td className="border-2 border-ink px-2 py-1">
                      <input type="checkbox" checked={e.valid} aria-label={`Page ${e.page} valid`} onChange={(ev) => setEntry(e.page, { valid: ev.target.checked })} />
                    </td>
                    <td className="border-2 border-ink px-2 py-1">
                      <input type="checkbox" checked={e.present} disabled={!e.valid} aria-label={`Page ${e.page} present`} onChange={(ev) => setEntry(e.page, { present: ev.target.checked })} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="mt-4">
            {t.ok ? (
              <>
                <AddressBits t={t} />
                <p className="mt-2 text-sm text-body">
                  Page <strong>{t.vpn}</strong>, offset <strong>{hex(t.offset, 3)}</strong> ({t.offsetBits} offset bits).
                </p>
                <label className="mt-3 block text-sm font-semibold text-ink">
                  Practice: what's the physical address? (or type “fault” / “invalid”)
                  <input
                    value={guessText}
                    onChange={(e) => setGuess({ key, text: e.target.value })}
                    spellCheck={false}
                    className="mt-1 w-full rounded-md border-2 border-ink bg-white px-3 py-2 font-mono outline-none focus:ring-4 focus:ring-accent-bright/30"
                  />
                </label>
                {guessText && (
                  <p role="status" className={`brut-sm mt-2 px-3 py-2 text-sm font-bold text-ink ${
                    (t.outcome === "hit" && guessed === t.physical) || (t.outcome === "page-fault" && /fault/i.test(guessText)) || (t.outcome === "invalid" && /invalid/i.test(guessText)) ? "bg-[#7fd3a4]" : "bg-white"
                  }`}>
                    {(t.outcome === "hit" && guessed === t.physical) || (t.outcome === "page-fault" && /fault/i.test(guessText)) || (t.outcome === "invalid" && /invalid/i.test(guessText))
                      ? "Correct."
                      : "Not yet. Form check walks through it."}
                  </p>
                )}
              </>
            ) : (
              <p role="alert" className="brut-sm bg-[#f4a3a3] px-3 py-2 text-sm font-semibold text-ink">
                {t.error}
              </p>
            )}
          </div>
        </LabPanel>

        <LabPanel title="Allocation: first, best, worst fit">
          <label className="block text-sm font-semibold text-ink">
            Free holes (sizes, in order)
            <input value={holesText} onChange={(e) => setHolesText(e.target.value)} className="mt-1 w-full rounded-md border-2 border-ink bg-white px-3 py-2 font-mono outline-none focus:ring-4 focus:ring-accent-bright/30" />
          </label>
          <label className="mt-3 block text-sm font-semibold text-ink">
            Requests (in arrival order)
            <input value={reqText} onChange={(e) => setReqText(e.target.value)} className="mt-1 w-full rounded-md border-2 border-ink bg-white px-3 py-2 font-mono outline-none focus:ring-4 focus:ring-accent-bright/30" />
          </label>
          {!allocOk ? (
            <p role="alert" className="brut-sm mt-3 bg-[#f4a3a3] px-3 py-2 text-sm font-semibold text-ink">
              {holes.ok ? reqs.error : holes.error}
            </p>
          ) : (
            <div className="mt-4 space-y-4">
              {Object.entries(STRATEGIES).map(([k, name]) => (
                <div key={k}>
                  <div className="mb-1 flex items-center justify-between text-sm">
                    <span className="font-bold text-ink">{name}</span>
                    <span className={`label-mono font-bold ${results[k].failed.length ? "text-bad" : "text-good"}`}>
                      {results[k].failed.length ? `${results[k].failed.join(", ")} failed` : "all placed"}
                    </span>
                  </div>
                  <HoleMap holes={holes.values} result={results[k]} />
                </div>
              ))}
            </div>
          )}
        </LabPanel>
      </div>
    </LabShell>
  );
}
