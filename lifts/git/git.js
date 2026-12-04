// A tiny, pure Git model: commits, branches, HEAD. Enough to explain the graph.
// Every command returns a new repo plus a description of what changed.

export function initRepo() {
  return {
    commits: { C0: { id: "C0", parents: [], msg: "initial commit", lane: 0, order: 0 } },
    branches: { main: "C0" },
    lanes: { main: 0 },
    head: { branch: "main" },
    next: 1,
    order: 1,
  };
}

const clone = (r) => ({
  commits: { ...r.commits },
  branches: { ...r.branches },
  lanes: { ...r.lanes },
  head: { ...r.head },
  next: r.next,
  order: r.order,
});

export const headCommit = (r) => (r.head.branch ? r.branches[r.head.branch] : r.head.detached);

/** All ancestors of a commit, including itself. */
export function ancestors(r, id) {
  const seen = new Set();
  const stack = [id];
  while (stack.length) {
    const c = stack.pop();
    if (!c || seen.has(c)) continue;
    seen.add(c);
    stack.push(...r.commits[c].parents);
  }
  return seen;
}

/** Resolve a ref: branch name, commit id, HEAD, HEAD~n, name~n. */
export function resolve(r, ref) {
  const m = ref.match(/^(.+?)(?:~(\d+))?$/);
  let base = m[1];
  let id = base === "HEAD" ? headCommit(r) : r.branches[base] ?? (r.commits[base] ? base : null);
  if (!id) return null;
  for (let n = Number(m[2] ?? 0); n > 0; n--) {
    id = r.commits[id].parents[0];
    if (!id) return null;
  }
  return id;
}

function makeCommit(r, parents, msg, lane) {
  const id = `C${r.next++}`;
  r.commits[id] = { id, parents, msg, lane, order: r.order++ };
  return id;
}

function laneFor(r, branch) {
  if (r.lanes[branch] === undefined) r.lanes[branch] = Math.max(-1, ...Object.values(r.lanes)) + 1;
  return r.lanes[branch];
}

function moveHeadTo(r, id) {
  if (r.head.branch) r.branches[r.head.branch] = id;
  else r.head = { detached: id };
}

const ok = (repo, kind, text, extra = {}) => ({ ok: true, repo, kind, text, ...extra });
const err = (text) => ({ ok: false, text });

/** Split a command line into words, keeping quoted strings together. */
function words(line) {
  return [...line.matchAll(/"([^"]*)"|'([^']*)'|(\S+)/g)].map((m) => m[1] ?? m[2] ?? m[3]);
}

/**
 * Run one command line against a repo. Returns { ok, repo, kind, text, created, moved } or { ok:false, text }.
 */
export function runCommand(repo, line) {
  const w = words(line.trim());
  if (!w.length) return err("Empty line.");
  if (w[0] !== "git") return err("Commands start with git, e.g. git commit -m \"msg\".");
  const [cmd, ...args] = w.slice(1);
  const r = clone(repo);
  const cur = headCommit(r);
  const where = r.head.branch ? `branch ${r.head.branch}` : `detached HEAD at ${cur}`;

  switch (cmd) {
    case "commit": {
      const mi = args.indexOf("-m");
      const msg = mi >= 0 ? args[mi + 1] ?? "" : `change ${r.next}`;
      const lane = r.head.branch ? laneFor(r, r.head.branch) : r.commits[cur].lane;
      const id = makeCommit(r, [cur], msg || `change ${r.next}`, lane);
      moveHeadTo(r, id);
      return ok(r, "commit", `New commit ${id} on ${where}. Its parent is ${cur}, and ${r.head.branch ?? "HEAD"} now points to ${id}.`, { created: [id], moved: [r.head.branch ?? "HEAD"] });
    }
    case "branch": {
      if (!args.length) return ok(r, "info", `Branches: ${Object.keys(r.branches).join(", ")}. Current: ${r.head.branch ?? "(detached)"}.`);
      if (args[0] === "-d" || args[0] === "-D") {
        const name = args[1];
        if (!r.branches[name]) return err(`No branch named ${name}.`);
        if (r.head.branch === name) return err(`Can't delete ${name}: you're on it. Switch to another branch first.`);
        const merged = ancestors(r, cur).has(r.branches[name]);
        if (!merged && args[0] === "-d") return err(`${name} has commits not in ${where}. Use -D to force (they'd become unreachable).`);
        delete r.branches[name];
        return ok(r, "branch-delete", `Deleted the label ${name}. The commits stay; only the pointer is gone.`, { moved: [name] });
      }
      const name = args[0];
      if (!/^[\w./-]+$/.test(name)) return err(`"${name}" isn't a valid branch name.`);
      if (r.branches[name]) return err(`A branch named ${name} already exists.`);
      const at = args[1] ? resolve(r, args[1]) : cur;
      if (!at) return err(`Can't find ${args[1]}.`);
      r.branches[name] = at;
      return ok(r, "branch", `Created ${name} pointing at ${at}. It's just a new label: no commits were copied. You're still on ${where}.`, { moved: [name] });
    }
    case "checkout":
    case "switch": {
      const create = args[0] === "-b" || args[0] === "-c";
      if (create) {
        const name = args[1];
        if (!name) return err("Give the new branch a name.");
        if (r.branches[name]) return err(`A branch named ${name} already exists.`);
        r.branches[name] = cur;
        r.head = { branch: name };
        return ok(r, "switch", `Created ${name} at ${cur} and switched to it. HEAD → ${name} → ${cur}.`, { moved: [name, "HEAD"] });
      }
      const target = args[0];
      if (!target) return err("Switch to what? Give a branch name.");
      if (r.branches[target]) {
        r.head = { branch: target };
        return ok(r, "switch", `HEAD now points to ${target} (at ${r.branches[target]}). Your files now match that commit.`, { moved: ["HEAD"] });
      }
      const id = resolve(r, target);
      if (!id) return err(`No branch or commit called ${target}.`);
      if (cmd === "switch" && !args.includes("--detach")) return err(`${target} is a commit, not a branch. Use git switch --detach ${target} or git checkout ${target}.`);
      r.head = { detached: id };
      return ok(r, "detach", `Detached HEAD at ${id}. HEAD points straight at a commit, not a branch. New commits here won't belong to any branch unless you create one.`, { moved: ["HEAD"] });
    }
    case "merge": {
      const name = args[0];
      const theirs = name && resolve(r, name);
      if (!theirs) return err(`Can't find ${name ?? "(nothing)"} to merge.`);
      const mine = ancestors(r, cur);
      if (mine.has(theirs)) return ok(r, "noop", `Already up to date: ${theirs} is already part of ${where}.`);
      if (ancestors(r, theirs).has(cur)) {
        moveHeadTo(r, theirs);
        return ok(r, "ff", `Fast-forward: ${r.head.branch ?? "HEAD"} just slides forward to ${theirs}. No new commit needed, because nothing happened on this side since they split.`, { moved: [r.head.branch ?? "HEAD"] });
      }
      const lane = r.head.branch ? laneFor(r, r.head.branch) : r.commits[cur].lane;
      const id = makeCommit(r, [cur, theirs], `Merge ${name}`, lane);
      moveHeadTo(r, id);
      return ok(r, "merge", `Both sides have new work, so Git makes a merge commit ${id} with two parents: ${cur} (yours) and ${theirs} (${name}).`, { created: [id], moved: [r.head.branch ?? "HEAD"] });
    }
    case "rebase": {
      const name = args[0];
      const onto = name && resolve(r, name);
      if (!onto) return err(`Can't find ${name ?? "(nothing)"} to rebase onto.`);
      if (!r.head.branch) return err("Rebase a branch, not a detached HEAD, in this simulator.");
      const base = ancestors(r, onto);
      if (ancestors(r, cur).has(onto)) return ok(r, "noop", `${r.head.branch} already contains ${name}. Nothing to rebase.`);
      // commits on our side not reachable from onto, oldest first (first-parent chain)
      const mine = [];
      for (let c = cur; c && !base.has(c); c = r.commits[c].parents[0]) mine.unshift(c);
      let tip = onto;
      const created = [];
      const lane = laneFor(r, r.head.branch);
      for (const c of mine) {
        tip = makeCommit(r, [tip], `${r.commits[c].msg} (rebased)`, lane);
        r.commits[tip].copyOf = c;
        created.push(tip);
      }
      r.branches[r.head.branch] = tip;
      return ok(r, "rebase", `Replayed ${mine.join(", ")} on top of ${onto} as new commits ${created.join(", ")}. The old ones are left behind, unreachable. History is now a straight line.`, { created, moved: [r.head.branch], abandoned: mine });
    }
    case "reset": {
      const mode = args.find((a) => a.startsWith("--")) ?? "--mixed";
      const ref = args.find((a) => !a.startsWith("--"));
      const id = ref && resolve(r, ref);
      if (!id) return err(`Can't find ${ref ?? "(nothing)"}. Try git reset --hard HEAD~1.`);
      moveHeadTo(r, id);
      return ok(r, "reset", `${r.head.branch ?? "HEAD"} moved back to ${id} (${mode}). ${mode === "--hard" ? "Working files now match it too, so uncommitted work is gone." : "Your files keep their changes, now uncommitted."} The commits after it are no longer on this branch.`, { moved: [r.head.branch ?? "HEAD"] });
    }
    case "cherry-pick": {
      const id = args[0] && resolve(r, args[0]);
      if (!id) return err(`Can't find ${args[0] ?? "(nothing)"}.`);
      if (ancestors(r, cur).has(id)) return err(`${id} is already in ${where}.`);
      const lane = r.head.branch ? laneFor(r, r.head.branch) : r.commits[cur].lane;
      const nid = makeCommit(r, [cur], `${r.commits[id].msg} (picked)`, lane);
      r.commits[nid].copyOf = id;
      moveHeadTo(r, nid);
      return ok(r, "cherry-pick", `Copied the change from ${id} as a new commit ${nid} on ${where}. Same change, different commit id and parent.`, { created: [nid], moved: [r.head.branch ?? "HEAD"] });
    }
    case "log": {
      const chain = [];
      for (let c = cur; c; c = r.commits[c].parents[0]) chain.push(`${c} ${r.commits[c].msg}`);
      return ok(r, "info", chain.join("  ←  "));
    }
    case "status":
      return ok(r, "info", `On ${where}. HEAD is at ${cur}.`);
    default:
      return err(`This simulator knows: commit, branch, switch, checkout, merge, rebase, reset, cherry-pick, log, status.`);
  }
}

/** Run a whole script. Returns { results: [{ line, ...result, before, after }], final }. */
export function runScript(text) {
  let repo = initRepo();
  const results = [];
  for (const raw of text.split("\n")) {
    const line = raw.trim();
    if (!line || line.startsWith("#")) continue;
    const res = runCommand(repo, line);
    results.push({ line, ...res, before: repo, after: res.ok ? res.repo : repo });
    if (res.ok) repo = res.repo;
  }
  return { results, final: repo };
}

/** Commits reachable from any branch or HEAD. */
export function reachable(r) {
  const all = new Set();
  for (const id of [...Object.values(r.branches), headCommit(r)]) for (const c of ancestors(r, id)) all.add(c);
  return all;
}
