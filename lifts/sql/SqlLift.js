"use client";

import { useMemo, useState } from "react";
import { Filter, Layers, Rows3, Table2 } from "lucide-react";
import LiftShell from "@/components/LiftShell";
import { getLift } from "@/lib/lifts";
import { execute, fmt, parseQuery, parseTables } from "./sql";

const SAMPLE_TABLES = `students(id, name, major_id, gpa)
1, Sam, 10, 3.4
2, Lina, 20, 3.9
3, Omar, NULL, 2.8
4, Maya, 10, 3.1
5, Karim, 20, 3.6

majors(id, title)
10, CS
20, Math
30, Physics`;

const PRESETS = {
  "Left join": "SELECT s.name, m.title\nFROM students s\nLEFT JOIN majors m ON s.major_id = m.id",
  "Inner join": "SELECT s.name, m.title\nFROM students s\nJOIN majors m ON s.major_id = m.id",
  "Group by": "SELECT m.title, COUNT(*) AS students, AVG(s.gpa) AS avg_gpa\nFROM students s\nJOIN majors m ON s.major_id = m.id\nGROUP BY m.title\nORDER BY students DESC",
  "Where + order": "SELECT name, gpa\nFROM students\nWHERE gpa >= 3.2 OR major_id IS NULL\nORDER BY gpa DESC\nLIMIT 3",
  "Full join": "SELECT s.name, m.title\nFROM students s\nFULL JOIN majors m ON s.major_id = m.id",
};
const ORDER = ["FROM", "JOIN", "WHERE", "GROUP BY", "SELECT", "ORDER BY", "LIMIT"];

/* ---------- views ---------- */

export function DataTable({ cols, rows, mark, caption, compact }) {
  return (
    <div className="overflow-x-auto">
      <table className={`w-full border-collapse text-left font-mono ${compact ? "text-xs" : "text-sm"}`}>
        {caption && <caption className="label-mono mb-1 text-left font-bold text-ink">{caption}</caption>}
        <thead>
          <tr>
            {cols.map((c) => (
              <th key={c} className="border-2 border-ink bg-panel-2 px-2 py-1 font-bold text-ink">
                {c}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => {
            const m = mark?.(i);
            const bg = m === "keep" ? "bg-[#7fd3a4]" : m === "drop" ? "bg-[#f4a3a3] line-through opacity-70" : m === "unknown" ? "bg-[var(--cat-time)] line-through opacity-80" : m === "hot" ? "bg-[var(--cat-security)]" : m === "dim" ? "opacity-40" : "";
            return (
              <tr key={i} className={bg}>
                {r.map((v, k) => (
                  <td key={k} className={`border-2 border-ink px-2 py-1 ${v === null ? "italic text-muted" : "text-ink"}`}>
                    {fmt(v)}
                  </td>
                ))}
              </tr>
            );
          })}
          {!rows.length && (
            <tr>
              <td colSpan={cols.length || 1} className="border-2 border-ink px-2 py-2 text-center text-muted">
                (no rows)
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}

function Pipeline({ active, present }) {
  return (
    <div className="flex flex-wrap items-center justify-center gap-1.5 py-2" aria-label={`Execution order, current stage ${active}`}>
      {ORDER.filter((s) => present.includes(s)).map((s, i, arr) => (
        <span key={s} className="flex items-center gap-1.5">
          <span className={`brut-sm px-2 py-1 font-mono text-xs font-bold ${s === active ? "bg-accent text-white" : "bg-white text-ink"}`}>{s}</span>
          {i < arr.length - 1 && <span className="font-bold text-ink">→</span>}
        </span>
      ))}
    </div>
  );
}

const rowsOf = (keys, objs) => objs.map((o) => keys.map((k) => o[k]));

/* ---------- lesson ---------- */

function buildLesson({ q, stages, result, tables }) {
  const steps = [];
  const worlds = [];
  const meta = [];
  const starts = {};
  const present = ["FROM", q.join && "JOIN", q.where && "WHERE", (q.groupBy || stages.group) && "GROUP BY", "SELECT", q.orderBy && "ORDER BY", q.limit !== null && "LIMIT"].filter(Boolean);
  const push = (part, stage, data, chip, step) => {
    if (starts[part] === undefined) starts[part] = steps.length;
    steps.push(step);
    worlds.push(
      <div className="space-y-3">
        <Pipeline active={stage} present={present} />
        {data}
      </div>
    );
    meta.push({ part, ...chip });
  };

  push("1 · Order", null, null, {}, {
    label: "Real order",
    tag: "concept",
    title: "SQL runs in a different order than you write it",
    body: "You write SELECT first, but the database starts with FROM: it gathers rows, joins, filters, groups, and only then picks the columns. That's why you can't use a SELECT alias inside WHERE.",
    keyIdea: "FROM → JOIN → WHERE → GROUP BY → SELECT → ORDER BY → LIMIT",
    changes: [`Your query uses: ${present.join(" → ")}`],
  });

  const f = stages.from;
  push("2 · FROM", "FROM", <DataTable cols={f.keys} rows={rowsOf(f.keys, f.rows)} caption={`${f.table} AS ${f.alias}`} />, { rows: f.rows.length }, {
    label: "FROM",
    tag: "try it",
    title: `Start with every row of ${f.table}`,
    body: `${f.rows.length} rows. Each column is now known by its table alias, like ${f.keys[0]}.`,
    changes: [`${f.rows.length} rows in play`],
  });

  if (stages.join) {
    const j = stages.join;
    const leftKeys = f.keys;
    push("3 · JOIN", "JOIN", <DataTable cols={j.rkeys} rows={rowsOf(j.rkeys, j.right)} caption={`${j.table} AS ${j.alias}`} />, { rows: f.rows.length }, {
      label: `${j.type} JOIN`,
      tag: "concept",
      title: `${j.type} JOIN ${j.table} ON ${j.lk} = ${j.rk}`,
      body: {
        INNER: "Keep only pairs where the ON condition is true. Rows without a partner disappear.",
        LEFT: "Keep every left row. If it has no partner, pad the right side with NULLs.",
        RIGHT: "Keep every right row. If it has no partner, pad the left side with NULLs.",
        FULL: "Keep everything from both sides, padding with NULLs wherever there's no partner.",
      }[j.type],
      keyIdea: "NULL = NULL is not true in SQL, so a NULL key never matches anything.",
      changes: [`Match ${j.lk} against ${j.rk}`],
    });
    j.perLeft.slice(0, 8).forEach((pl) => {
      const lrow = f.rows[pl.li];
      push(
        "3 · JOIN",
        "JOIN",
        <div className="grid gap-3 md:grid-cols-2">
          <DataTable cols={leftKeys} rows={rowsOf(leftKeys, f.rows)} mark={(i) => (i === pl.li ? "hot" : "dim")} compact caption="left" />
          <DataTable cols={j.rkeys} rows={rowsOf(j.rkeys, j.right)} mark={(i) => (pl.matches.includes(i) ? "keep" : "dim")} compact caption="right" />
        </div>,
        { rows: j.rows.length },
        {
          label: `row ${pl.li + 1}`,
          tag: pl.matches.length ? "try it" : "watch out",
          title: `${lrow[leftKeys[1]] ?? lrow[leftKeys[0]]}: ${j.lk} = ${fmt(pl.value)} → ${pl.matches.length} match${pl.matches.length === 1 ? "" : "es"}`,
          body: pl.matches.length
            ? `Every right row whose ${j.rk} equals ${fmt(pl.value)} pairs up with this row.`
            : pl.value === null
              ? `The key is NULL, and NULL never equals anything. ${j.type === "LEFT" || j.type === "FULL" ? "LEFT/FULL keeps the row with NULLs on the right." : "INNER/RIGHT drops it."}`
              : `Nothing on the right has ${j.rk} = ${fmt(pl.value)}. ${j.type === "LEFT" || j.type === "FULL" ? "It's kept with NULLs on the right." : "It's dropped."}`,
          changes: [pl.matches.length ? `${pl.matches.length} joined row(s)` : j.type === "LEFT" || j.type === "FULL" ? "1 row padded with NULLs" : "0 rows"],
        }
      );
    });
    if (j.rightOnly.length) {
      push("3 · JOIN", "JOIN", <DataTable cols={j.rkeys} rows={rowsOf(j.rkeys, j.right)} mark={(i) => (j.rightOnly.includes(i) ? (j.type === "RIGHT" || j.type === "FULL" ? "keep" : "drop") : "dim")} caption="right rows nobody matched" />, { rows: j.rows.length }, {
        label: "Unmatched right",
        tag: "watch out",
        title: `${j.rightOnly.length} right row${j.rightOnly.length === 1 ? "" : "s"} never matched`,
        body: j.type === "RIGHT" || j.type === "FULL" ? "RIGHT/FULL keeps them, with NULLs on the left side." : `${j.type} JOIN drops them.`,
        changes: [j.type === "RIGHT" || j.type === "FULL" ? "Kept with NULLs" : "Dropped"],
      });
    }
    const jk = [...f.keys, ...j.rkeys];
    push("3 · JOIN", "JOIN", <DataTable cols={jk} rows={rowsOf(jk, j.rows)} caption="after the join" compact />, { rows: j.rows.length }, {
      label: "Joined",
      tag: "recap",
      title: `${j.rows.length} rows after the ${j.type} JOIN`,
      body: "Each row now has columns from both tables.",
      changes: [`${f.rows.length} × ${j.right.length} pairs checked`, `${j.rows.length} rows out`],
    });
  }

  const keysNow = stages.join ? [...f.keys, ...stages.join.rkeys] : f.keys;
  if (stages.where) {
    const w = stages.where;
    const kept = w.checks.filter((c) => c.result === true).length;
    const unknown = w.checks.filter((c) => c.result === null).length;
    push("4 · WHERE", "WHERE", <DataTable cols={keysNow} rows={rowsOf(keysNow, w.checks.map((c) => c.row))} mark={(i) => (w.checks[i].result === true ? "keep" : w.checks[i].result === null ? "unknown" : "drop")} compact />, { rows: kept }, {
      label: "WHERE",
      tag: unknown ? "watch out" : "try it",
      title: `WHERE ${w.text}: keep ${kept} of ${w.checks.length}`,
      body: unknown
        ? `${unknown} row${unknown === 1 ? "" : "s"} gave UNKNOWN because of a NULL (amber). WHERE keeps only TRUE, so UNKNOWN rows are dropped too. Use IS NULL to test for NULL.`
        : "Each row is tested; only rows where the condition is TRUE survive.",
      changes: [`Kept: ${kept}`, `Dropped: ${w.checks.length - kept}`],
    });
  }

  if (stages.group) {
    const g = stages.group;
    push("5 · GROUP BY", "GROUP BY", <DataTable cols={[g.key ?? "(whole table)", "rows in group"]} rows={g.groups.map((x) => [g.key ? x.value : "all rows", x.size])} />, { rows: g.groups.length }, {
      label: "GROUP BY",
      tag: "concept",
      title: g.key ? `GROUP BY ${g.key}: ${g.groups.length} groups` : "Aggregates without GROUP BY: one group",
      body: "Rows with the same value share a group. Aggregates like COUNT and AVG then squash each group into one row. Every selected column must be grouped or aggregated.",
      changes: g.groups.map((x) => `${g.key ? fmt(x.value) : "all"}: ${x.size} rows`),
    });
  }

  push("6 · SELECT", "SELECT", <DataTable cols={stages.select.cols} rows={stages.select.rows} />, { rows: stages.select.rows.length }, {
    label: "SELECT",
    tag: "try it",
    title: `SELECT picks ${stages.select.cols.length} column${stages.select.cols.length === 1 ? "" : "s"}`,
    body: q.distinct ? "DISTINCT then removes duplicate rows." : "Only now are the output columns chosen and named (aliases from AS apply here).",
    changes: stages.select.cols.map((c) => `Column: ${c}`),
  });

  if (stages.order || stages.limit) {
    push("7 · ORDER/LIMIT", stages.limit ? "LIMIT" : "ORDER BY", <DataTable cols={result.cols} rows={result.rows} />, { rows: result.rows.length }, {
      label: "Sort/limit",
      tag: "try it",
      title: [stages.order && `ORDER BY ${stages.order.col} ${stages.order.dir}`, stages.limit && `LIMIT ${stages.limit.n}`].filter(Boolean).join(", "),
      body: "Sorting happens near the very end, and LIMIT just cuts the sorted list. Without ORDER BY, row order isn't guaranteed.",
      changes: [stages.limit ? `${stages.limit.before} → ${result.rows.length} rows` : `${result.rows.length} rows, sorted`],
    });
  }

  let comparison = null;
  if (q.join) {
    comparison = ["INNER", "LEFT", "RIGHT", "FULL"].map((type) => {
      const r = execute({ ...q, join: { ...q.join, type }, where: null, groupBy: null, items: [{ star: true }], orderBy: null, limit: null, distinct: false }, tables);
      return [type, r.ok ? r.result.rows.length : "—"];
    });
  }
  push("Recap", null, <DataTable cols={result.cols} rows={result.rows} caption="final result" />, { rows: result.rows.length }, {
    label: "Recap",
    tag: "recap",
    title: `Rep complete: ${result.rows.length} row${result.rows.length === 1 ? "" : "s"}`,
    body: (
      <ol className="list-decimal space-y-1 pl-5">
        <li>SQL runs FROM → JOIN → WHERE → GROUP BY → SELECT → ORDER BY → LIMIT.</li>
        <li>Join types differ only in what happens to rows without a partner.</li>
        <li>NULL never equals anything; comparisons with NULL are UNKNOWN.</li>
        <li>GROUP BY turns many rows into one row per group.</li>
      </ol>
    ),
    stage: comparison && <DataTable cols={["join type", "rows (before WHERE)"]} rows={comparison} caption="same tables, every join type" />,
    changes: ["Try the other join types on the same tables"],
  });

  const chips = (i) => {
    const m = meta[i];
    return [
      { Icon: Layers, label: "Stage", value: m.part, highlight: true },
      { Icon: Rows3, label: "Rows", value: m.rows === undefined ? null : String(m.rows) },
      { Icon: Table2, label: "Tables", value: q.join ? "2" : "1" },
      { Icon: Filter, label: "Result", value: i === steps.length - 1 ? `${result.rows.length} rows` : null, tone: i === steps.length - 1 ? "good" : undefined },
    ];
  };

  return {
    lesson: {
      crumb: "Form check / Data / SQL",
      title: "How a SQL Query Actually Runs",
      subtitle: "Your query, stage by stage, on your tables.",
      minutes: 8,
      level: "Beginner",
      legend: [
        { color: "#7fd3a4", label: "kept / matched" },
        { color: "#f4a3a3", label: "dropped" },
        { color: "#f2c35e", label: "unknown (NULL)" },
      ],
      learn: [
        { text: "The real execution order", step: 0 },
        { text: "How each join type pairs rows", step: starts["3 · JOIN"] ?? 1 },
        { text: "Why NULL breaks comparisons", step: starts["4 · WHERE"] ?? starts["3 · JOIN"] ?? 1 },
        { text: "What GROUP BY does to rows", step: starts["5 · GROUP BY"] ?? starts["6 · SELECT"] },
      ],
      world: (i) => worlds[i],
    },
    steps: steps.map((s, i) => ({ ...s, chips: chips(i) })),
  };
}

/* ---------- lift ---------- */

export default function SqlLift() {
  const lift = getLift("sql");
  const [tablesText, setTablesText] = useState(SAMPLE_TABLES);
  const [query, setQuery] = useState(PRESETS["Left join"]);
  const tables = useMemo(() => parseTables(tablesText), [tablesText]);
  const parsed = useMemo(() => parseQuery(query), [query]);
  const run = useMemo(() => (tables.ok && parsed.ok ? execute(parsed.q, tables.tables) : null), [tables, parsed]);
  const error = !tables.ok ? tables.error : !parsed.ok ? parsed.error : run && !run.ok ? run.error : null;
  const lesson = useMemo(() => (run?.ok ? buildLesson({ q: parsed.q, stages: run.stages, result: run.result, tables: tables.tables }) : null), [run, parsed, tables]);

  return (
    <LiftShell lift={lift} lesson={lesson} formCheckDisabledReason={error ? `Fix this first: ${error}` : null} resetKey={`${tablesText}\u0000${query}`}>
      <div className="grid gap-5 lg:grid-cols-2">
        <div className="space-y-5">
          <div className="brut overflow-hidden">
            <div className="flex items-center justify-between border-b-2 border-ink bg-panel-2 px-4 py-2">
              <span className="label-mono font-bold text-ink">Query</span>
            </div>
            <div className="p-4">
              <div className="mb-3 flex flex-wrap gap-1.5">
                {Object.entries(PRESETS).map(([name, sql]) => (
                  <button key={name} onClick={() => setQuery(sql)} className={`brut-sm brut-press px-2 py-0.5 text-xs font-bold ${sql === query ? "bg-ink text-white" : "bg-white text-ink"}`}>
                    {name}
                  </button>
                ))}
              </div>
              <textarea
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                rows={6}
                spellCheck={false}
                aria-label="SQL query"
                className="w-full rounded-md border-2 border-ink bg-[#102a3a] p-3 font-mono text-sm text-[#cfe9f7] outline-none focus:ring-4 focus:ring-accent-bright/30"
              />
              <p className="mt-2 text-xs text-muted">SELECT [DISTINCT] … FROM … [INNER/LEFT/RIGHT/FULL JOIN … ON a = b] [WHERE] [GROUP BY] [ORDER BY] [LIMIT]</p>
            </div>
          </div>
          <div className="brut overflow-hidden">
            <div className="border-b-2 border-ink bg-panel-2 px-4 py-2">
              <span className="label-mono font-bold text-ink">Tables (edit them)</span>
            </div>
            <div className="p-4">
              <textarea
                value={tablesText}
                onChange={(e) => setTablesText(e.target.value)}
                rows={11}
                spellCheck={false}
                aria-label="Table data"
                className="w-full rounded-md border-2 border-ink bg-white p-3 font-mono text-sm outline-none focus:ring-4 focus:ring-accent-bright/30"
              />
              <p className="mt-2 text-xs text-muted">One table per block: a header like name(col1, col2), then comma-separated rows. NULL for missing values.</p>
            </div>
          </div>
        </div>
        <div className="space-y-5">
          <div className="brut overflow-hidden">
            <div className="flex items-center justify-between border-b-2 border-ink bg-panel-2 px-4 py-2">
              <span className="label-mono font-bold text-ink">Result</span>
              {run?.ok && <span className="label-mono rounded border-2 border-ink bg-[#7fd3a4] px-1.5 text-[10px] font-bold text-ink">{run.result.rows.length} rows</span>}
            </div>
            <div className="p-4">
              {error ? (
                <p role="alert" className="brut-sm bg-[#f4a3a3] px-3 py-2 text-sm font-semibold text-ink">
                  {error}
                </p>
              ) : (
                run && <DataTable cols={run.result.cols} rows={run.result.rows} />
              )}
            </div>
          </div>
          {tables.ok && (
            <div className="brut space-y-4 p-4">
              {Object.values(tables.tables).map((t) => (
                <DataTable key={t.name} cols={t.cols} rows={t.rows.map((r) => t.cols.map((c) => r[c]))} caption={t.name} compact />
              ))}
            </div>
          )}
        </div>
      </div>
    </LiftShell>
  );
}
