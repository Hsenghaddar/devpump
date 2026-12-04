"use client";

import { useMemo, useState } from "react";
import { motion } from "framer-motion";
import { Check, GitBranch, GitCommitHorizontal, GitMerge, MapPin, X } from "lucide-react";
import LiftShell from "@/components/LiftShell";
import { getLift } from "@/lib/lifts";
import { headCommit, reachable, runScript } from "./git";

const PRESETS = {
  "Feature + merge": `git commit -m "add login"
git switch -c feature
git commit -m "form"
git commit -m "validation"
git switch main
git commit -m "fix typo"
git merge feature`,
  "Fast-forward": `git commit -m "setup"
git switch -c hotfix
git commit -m "patch"
git switch main
git merge hotfix
git branch -d hotfix`,
  Rebase: `git commit -m "setup"
git switch -c feature
git commit -m "step 1"
git commit -m "step 2"
git switch main
git commit -m "urgent fix"
git switch feature
git rebase main
git switch main
git merge feature`,
  "Detached HEAD": `git commit -m "v1"
git commit -m "v2"
git checkout C1
git commit -m "experiment"
git switch main
git reset --hard HEAD~1
git cherry-pick C3`,
};
const LANE_COLORS = ["#1595d1", "#bd9fe0", "#f2c35e", "#7fd3c7", "#f4a27a", "#a8d672"];
const INK = "#102a3a";

/* ---------- graph ---------- */

export function GitGraph({ repo, created = [], moved = [], abandoned = [] }) {
  const live = reachable(repo);
  const commits = Object.values(repo.commits).sort((a, b) => a.order - b.order);
  const X = (c) => 50 + c.order * 78;
  const Y = (c) => 60 + c.lane * 74;
  const width = 90 + commits.length * 78;
  const lanes = Math.max(...commits.map((c) => c.lane)) + 1;
  const height = 70 + lanes * 74;
  const head = headCommit(repo);
  const labels = {};
  for (const [name, id] of Object.entries(repo.branches)) (labels[id] ??= []).push(name);
  return (
    <div className="overflow-x-auto">
      <svg viewBox={`0 0 ${width} ${height}`} style={{ minWidth: Math.min(width, 900) }} className="block h-auto w-full" role="img" aria-label="Commit graph">
        {commits.flatMap((c) =>
          c.parents.map((p, i) => {
            const pc = repo.commits[p];
            const dim = !live.has(c.id);
            return (
              <path
                key={`${c.id}-${p}`}
                d={`M${X(pc)},${Y(pc)} C${X(pc) + 40},${Y(pc)} ${X(c) - 40},${Y(c)} ${X(c)},${Y(c)}`}
                fill="none"
                stroke={dim ? "#9aaab5" : INK}
                strokeWidth={i ? 2 : 2.5}
                strokeDasharray={dim || i ? "5 4" : undefined}
              />
            );
          })
        )}
        {commits.map((c) => {
          const dim = !live.has(c.id);
          const isNew = created.includes(c.id);
          const left = abandoned.includes(c.id);
          return (
            <motion.g key={c.id} initial={isNew ? { opacity: 0, scale: 0.4 } : false} animate={{ opacity: dim ? 0.45 : 1, scale: 1 }} style={{ transformOrigin: `${X(c)}px ${Y(c)}px` }}>
              <circle cx={X(c)} cy={Y(c)} r={18} fill={isNew ? "#0b6f9e" : LANE_COLORS[c.lane % LANE_COLORS.length]} stroke={INK} strokeWidth={2.5} strokeDasharray={dim ? "4 3" : undefined} />
              {c.parents.length > 1 && <circle cx={X(c)} cy={Y(c)} r={11} fill="none" stroke={isNew ? "#fff" : INK} strokeWidth={1.5} />}
              <text x={X(c)} y={Y(c) + 4} textAnchor="middle" fontSize="11" fontWeight="800" fill={isNew ? "#fff" : INK} className="iso-text">
                {c.id}
              </text>
              <text x={X(c)} y={Y(c) + 33} textAnchor="middle" fontSize="9" fill="#4d6170">
                {c.msg.length > 14 ? `${c.msg.slice(0, 13)}…` : c.msg}
              </text>
              {left && (
                <text x={X(c)} y={Y(c) - 24} textAnchor="middle" fontSize="9" fontWeight="700" fill="#dc3545">
                  left behind
                </text>
              )}
            </motion.g>
          );
        })}
        {Object.entries(labels).map(([id, names]) => {
          const c = repo.commits[id];
          return names.map((name, k) => {
            const isHead = repo.head.branch === name;
            const hot = moved.includes(name);
            const w = name.length * 7 + (isHead ? 46 : 16);
            const x = X(c) - w / 2;
            const y = Y(c) - 52 - k * 22;
            return (
              <g key={name}>
                <rect x={x} y={y} width={w} height={18} rx={4} fill={hot ? "#0b6f9e" : "#fff"} stroke={INK} strokeWidth={1.8} />
                <text x={x + 6} y={y + 13} fontSize="11" fontWeight="800" fill={hot ? "#fff" : INK} className="iso-text">
                  {isHead ? `HEAD→${name}` : name}
                </text>
              </g>
            );
          });
        })}
        {repo.head.detached && (
          <g>
            <rect x={X(repo.commits[head]) - 26} y={Y(repo.commits[head]) + 40} width={52} height={18} rx={4} fill={moved.includes("HEAD") ? "#dc3545" : "#f4a3a3"} stroke={INK} strokeWidth={1.8} />
            <text x={X(repo.commits[head])} y={Y(repo.commits[head]) + 53} textAnchor="middle" fontSize="11" fontWeight="800" fill={INK} className="iso-text">
              HEAD
            </text>
          </g>
        )}
      </svg>
    </div>
  );
}

/* ---------- lesson ---------- */

function buildLesson(script) {
  const { results, final } = script;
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
  const first = results[0]?.before ?? final;

  push("1 · Model", <GitGraph repo={first} />, { commits: 1, branches: 1 }, {
    label: "Commits",
    tag: "concept",
    title: "A commit is a snapshot with a parent",
    body: "Each commit stores the whole project as it was, plus a pointer to the commit before it. Follow parents backwards and you get history. Commits never change once made.",
    keyIdea: "History is a graph of snapshots, each pointing to its parent(s).",
    changes: ["C0: the first snapshot, no parent"],
  });
  push("1 · Model", <GitGraph repo={first} moved={["main"]} />, { commits: 1, branches: 1 }, {
    label: "Branches",
    tag: "concept",
    title: "A branch is just a movable label",
    body: "main is a 41-byte file holding a commit id. Making a branch costs nothing: it's a new label. When you commit, the label you're on slides forward to the new commit.",
    keyIdea: "Branches point to commits. HEAD points to the branch you're on.",
    changes: ["HEAD → main → C0"],
  });

  results.forEach((r) => {
    const repo = r.after;
    push(
      "2 · Your commands",
      <GitGraph repo={repo} created={r.created} moved={r.moved} abandoned={r.abandoned} />,
      { commits: Object.keys(repo.commits).length, branches: Object.keys(repo.branches).length, head: repo.head.branch ?? `detached ${repo.head.detached}` },
      {
        label: r.line.replace(/^git /, "").split(" ").slice(0, 2).join(" "),
        tag: r.ok ? (r.kind === "detach" || r.kind === "reset" ? "watch out" : "try it") : "watch out",
        title: r.line,
        body: r.ok ? r.text : `Git would refuse this: ${r.text}`,
        changes: r.ok
          ? [
              ...(r.created?.length ? [`New commits: ${r.created.join(", ")}`] : []),
              ...(r.moved?.length ? [`Moved: ${r.moved.join(", ")}`] : []),
              `HEAD: ${repo.head.branch ? `→ ${repo.head.branch} → ${repo.branches[repo.head.branch]}` : `detached at ${repo.head.detached}`}`,
            ]
          : ["Nothing changed"],
      }
    );
  });

  push("3 · Merge vs rebase", <GitGraph repo={final} />, { commits: Object.keys(final.commits).length }, {
    label: "Merge/rebase",
    tag: "concept",
    title: "Merge keeps history; rebase rewrites it",
    body: (
      <>
        <p>
          <strong>Merge</strong> adds a commit with two parents. True history, but the graph gets busy. If one side hasn't moved, Git just
          fast-forwards the label.
        </p>
        <p>
          <strong>Rebase</strong> copies your commits onto the other branch as new commits (new ids), giving a straight line. Never rebase
          commits other people already pulled: you'd be replacing history they have.
        </p>
      </>
    ),
    keyIdea: "Merge = new commit joining two lines. Rebase = replay your commits somewhere else.",
    changes: ["Double ring = merge commit", "Faded dashed = unreachable (left behind)"],
  });

  push("4 · Undo", <GitGraph repo={final} />, {}, {
    label: "Undo",
    tag: "watch out",
    title: "reset moves a label; nothing is deleted right away",
    body: "git reset moves your branch label back. The later commits become unreachable (faded) but still exist for a while: git reflog can find them. On shared branches, prefer git revert, which adds a new commit that undoes a change instead of rewriting history.",
    changes: ["reset: move the label back", "revert: add an undo commit", "reflog: find “lost” commits"],
  });

  push("Recap", <GitGraph repo={final} />, {}, {
    label: "Recap",
    tag: "recap",
    title: "Rep complete: Git is a graph plus labels",
    body: (
      <ol className="list-decimal space-y-1 pl-5">
        <li>Commits are snapshots that point to their parents.</li>
        <li>Branches and HEAD are labels that point to commits.</li>
        <li>Commit = new node + move the current label.</li>
        <li>Merge joins lines; rebase replays commits as copies.</li>
        <li>Reset moves labels; unreachable commits fade away later.</li>
      </ol>
    ),
    changes: [`Final: ${Object.keys(final.branches).length} branches, ${reachable(final).size} reachable commits`],
  });

  const chips = (i) => {
    const m = meta[i];
    return [
      { Icon: GitBranch, label: "Part", value: m.part, highlight: true },
      { Icon: GitCommitHorizontal, label: "Commits", value: m.commits === undefined ? null : String(m.commits) },
      { Icon: GitMerge, label: "Branches", value: m.branches === undefined ? null : String(m.branches) },
      { Icon: MapPin, label: "HEAD", value: m.head ?? null },
    ];
  };

  return {
    lesson: {
      crumb: "Form check / Dev Workflow / Git",
      title: "How Git Really Tracks Your Work",
      subtitle: `Your ${results.length} commands, replayed on the commit graph.`,
      minutes: 8,
      level: "Beginner",
      legend: [
        { color: "#0b6f9e", label: "new / moved" },
        { color: "#1595d1", label: "main lane" },
        { color: "#bd9fe0", label: "other branch" },
      ],
      learn: [
        { text: "What a commit actually is", step: 0 },
        { text: "Why branches are cheap", step: 1 },
        { text: "What each of your commands did", step: starts["2 · Your commands"] ?? 2 },
        { text: "Merge vs rebase", step: starts["3 · Merge vs rebase"] },
        { text: "How reset and revert differ", step: starts["4 · Undo"] },
      ],
      world: (i) => worlds[i],
    },
    steps: steps.map((s, i) => ({ ...s, chips: chips(i) })),
  };
}

/* ---------- lift ---------- */

export default function GitLift() {
  const lift = getLift("git");
  const [text, setText] = useState(PRESETS["Feature + merge"]);
  const [line, setLine] = useState("");
  const script = useMemo(() => runScript(text), [text]);
  const lesson = useMemo(() => (script.results.length ? buildLesson(script) : null), [script]);
  const last = script.results.at(-1);

  const addLine = () => {
    const l = line.trim();
    if (!l) return;
    setText((t) => `${t.trimEnd()}\n${l.startsWith("git ") ? l : `git ${l}`}`);
    setLine("");
  };

  return (
    <LiftShell lift={lift} lesson={lesson} formCheckDisabledReason={script.results.length ? null : "Add at least one git command."} resetKey={text}>
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.5fr)]">
        <div className="space-y-5">
          <div className="brut overflow-hidden">
            <div className="flex items-center justify-between border-b-2 border-ink bg-panel-2 px-4 py-2">
              <span className="label-mono font-bold text-ink">Your commands</span>
              <button onClick={() => setText("")} className="text-xs font-semibold text-muted hover:text-ink">
                clear
              </button>
            </div>
            <div className="p-4">
              <div className="mb-3 flex flex-wrap gap-1.5">
                {Object.entries(PRESETS).map(([name, s]) => (
                  <button key={name} onClick={() => setText(s)} className={`brut-sm brut-press px-2 py-0.5 text-xs font-bold ${s === text ? "bg-ink text-white" : "bg-white text-ink"}`}>
                    {name}
                  </button>
                ))}
              </div>
              <textarea
                value={text}
                onChange={(e) => setText(e.target.value)}
                rows={9}
                spellCheck={false}
                aria-label="Git commands, one per line"
                className="w-full rounded-md border-2 border-ink bg-[#102a3a] p-3 font-mono text-sm text-[#cfe9f7] outline-none focus:ring-4 focus:ring-accent-bright/30"
              />
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  addLine();
                }}
                className="mt-2 flex gap-2"
              >
                <input
                  value={line}
                  onChange={(e) => setLine(e.target.value)}
                  placeholder="git commit -m &quot;next&quot;"
                  spellCheck={false}
                  aria-label="Add a command"
                  className="min-w-0 flex-1 rounded-md border-2 border-ink bg-white px-3 py-1.5 font-mono text-sm outline-none focus:ring-4 focus:ring-accent-bright/30"
                />
                <button className="brut-sm brut-press bg-ink px-3 py-1.5 text-sm font-bold text-white">Run</button>
              </form>
              <p className="mt-2 text-xs text-muted">Knows: commit, branch, switch / checkout, merge, rebase, reset, cherry-pick, log, status.</p>
            </div>
          </div>
          <div className="brut overflow-hidden">
            <div className="border-b-2 border-ink bg-panel-2 px-4 py-2">
              <span className="label-mono font-bold text-ink">Output</span>
            </div>
            <ol className="thin-scroll max-h-64 space-y-1.5 overflow-y-auto p-3 text-sm">
              {script.results.map((r, i) => (
                <li key={i} className="flex gap-2">
                  {r.ok ? <Check size={15} className="mt-0.5 shrink-0 text-good" /> : <X size={15} className="mt-0.5 shrink-0 text-bad" />}
                  <span>
                    <code className="font-bold text-ink">{r.line}</code>
                    <span className="block text-xs text-body">{r.text}</span>
                  </span>
                </li>
              ))}
              {!script.results.length && <li className="text-muted">No commands yet.</li>}
            </ol>
          </div>
        </div>
        <div className="brut overflow-hidden">
          <div className="flex items-center justify-between border-b-2 border-ink bg-panel-2 px-4 py-2">
            <span className="label-mono font-bold text-ink">Commit graph</span>
            <span className="label-mono text-muted">
              HEAD: {script.final.head.branch ?? `detached at ${script.final.head.detached}`}
            </span>
          </div>
          <div className="p-4">
            <GitGraph repo={script.final} created={last?.created} moved={last?.moved} abandoned={last?.abandoned} />
            <p className="mt-3 text-xs text-muted">
              Double ring = merge commit · faded dashed = unreachable · blue label = moved by the last command.
            </p>
          </div>
        </div>
      </div>
    </LiftShell>
  );
}
