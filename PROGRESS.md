# devpump: where we are

Last updated: 2026-12-04. Read this first when picking the work back up.

## Branches (stacked, none merged yet)

`main` ← `feat/jwt-regex-form-check` ← `feat/rhu-courses` ← `feat/git-sql-http-algorithms-system-design` (latest)

- GitHub's default branch is still `master`. Switch it to `main` (Settings → General → Default branch), then delete `master`.
- Next housekeeping: open PRs in order and merge them into `main`.

## What's live

| Area | Routes | Code |
|---|---|---|
| Lifts (tool + Form check) | `/lifts/jwt`, `regex`, `git`, `sql`, `http`, `sorting`, `graphs`, `data-structures` | `lib/lifts.js`, `lifts/<area>/` |
| RHU Programs | `/programs`, `/programs/rhu/cosc-421/*` (all 5 chapters), `/programs/rhu/cosc-451/memory-management`, `virtual-memory` | `lib/programs.js`, `labs/`, `components/labs/LabSwitch.js` |
| System design | `/system-design`, `caching`, `load-balancing`, `rate-limiting`, `consistent-hashing` | `lib/systemDesign.js`, `lifts/system/` |

## How things are built

- Every simulation is a pure function in its own file (e.g. `lifts/sql/sql.js`) and gets tested with Node before any UI.
- Form check = `components/StepPlayer.js`: `{ lesson, steps }`, optional `lesson.world(step)` for a scene that persists and grows, steps with `tag`, `title`, `body`, `keyIdea`, `changes`, `stage`, `chips`.
- Isometric scenes: `components/iso.js` (`World`, `IsoBox`, `Flow`, `Pill`).
- Style: JellyKit-like neo-brutalist layout in RHU ACM colours (`.brut`, `.brut-sm`, `.brut-press`, `.display`, `.hl-box` in `app/globals.css`). Strong tints, dark text, no emojis.
- Dynamic routes: `generateStaticParams` + `await params` inside a `<Suspense>` child (Cache Components).
- Round any `Math.sin/cos` SVG coordinates (hydration).
- Commits are authored by the repo owner only, with no AI co-author lines.

## Next up (not started)

1. COSC 451 remaining chapters: OS structure & Linux, processes & IPC (pipes), threads & synchronization, CPU scheduling (Gantt charts), deadlocks.
2. Planned lifts: Base64/UTF-8, Hash, Cron, CIDR, DNS, Password strength, Diff.
3. Daily Rep challenge, streaks, cheat sheets.
