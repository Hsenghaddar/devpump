// Stack, queue, binary search tree and hash table, driven by a script of operations.

export const STRUCTURES = {
  stack: { name: "Stack", ops: ["push x", "pop", "peek"], big: { push: "O(1)", pop: "O(1)", peek: "O(1)" }, idea: "Last in, first out (LIFO). Like a pile of plates: you add and remove at the top." },
  queue: { name: "Queue", ops: ["enqueue x", "dequeue", "peek"], big: { enqueue: "O(1)", dequeue: "O(1)", peek: "O(1)" }, idea: "First in, first out (FIFO). Like a line at a counter: join at the back, leave from the front." },
  bst: { name: "Binary search tree", ops: ["insert x", "search x", "delete x"], big: { insert: "O(h)", search: "O(h)", delete: "O(h)" }, idea: "Every node's left subtree holds smaller values and right subtree larger ones, so each comparison discards a whole side." },
  hash: { name: "Hash table", ops: ["put key value", "get key", "remove key"], big: { put: "O(1) avg", get: "O(1) avg", remove: "O(1) avg" }, idea: "A hash function turns the key into a bucket number. Keys that land in the same bucket (a collision) share a chain." },
};
export const BUCKETS = 7;

export function hashKey(key) {
  if (/^-?\d+$/.test(key)) return { value: ((Number(key) % BUCKETS) + BUCKETS) % BUCKETS, how: `${key} mod ${BUCKETS}` };
  const sum = [...key].reduce((s, c) => s + c.charCodeAt(0), 0);
  return { value: sum % BUCKETS, how: `(sum of char codes ${sum}) mod ${BUCKETS}` };
}

const initial = (kind) => (kind === "bst" ? { root: null } : kind === "hash" ? { buckets: Array.from({ length: BUCKETS }, () => []) } : { items: [] });

function bstInsert(node, v, path) {
  if (!node) return { value: v, left: null, right: null };
  path.push(node.value);
  if (v < node.value) return { ...node, left: bstInsert(node.left, v, path) };
  if (v > node.value) return { ...node, right: bstInsert(node.right, v, path) };
  return node;
}
function bstFind(node, v, path) {
  while (node) {
    path.push(node.value);
    if (v === node.value) return true;
    node = v < node.value ? node.left : node.right;
  }
  return false;
}
function bstDelete(node, v, info) {
  if (!node) return null;
  if (v < node.value) return { ...node, left: bstDelete(node.left, v, info) };
  if (v > node.value) return { ...node, right: bstDelete(node.right, v, info) };
  info.found = true;
  if (!node.left || !node.right) {
    info.case = node.left || node.right ? "one child: the child takes its place" : "a leaf: just remove it";
    return node.left ?? node.right;
  }
  let s = node.right;
  while (s.left) s = s.left;
  info.case = `two children: replace it with its in-order successor ${s.value}, then delete ${s.value} from the right subtree`;
  return { ...node, value: s.value, right: bstDelete(node.right, s.value, {}) };
}
export function bstHeight(n) {
  return n ? 1 + Math.max(bstHeight(n.left), bstHeight(n.right)) : 0;
}

/** Run a script. Returns { ok, steps: [{ line, ok, text, state, touched }], final } or a parse error. */
export function runOps(kind, text) {
  let state = initial(kind);
  const steps = [];
  for (const [n, raw] of text.split("\n").entries()) {
    const line = raw.trim();
    if (!line) continue;
    const [op, ...args] = line.split(/\s+/);
    const res = apply(kind, state, op.toLowerCase(), args);
    if (res.error) return { ok: false, error: `Line ${n + 1} (${line}): ${res.error}` };
    steps.push({ line, ...res, before: state });
    state = res.state;
    if (steps.length > 40) return { ok: false, error: "Keep it to 40 operations or fewer." };
  }
  if (!steps.length) return { ok: false, error: "Add at least one operation." };
  return { ok: true, steps, final: state };
}

function num(args) {
  if (args.length !== 1 || !/^-?\d+$/.test(args[0])) return null;
  return Number(args[0]);
}

function apply(kind, s, op, args) {
  if (kind === "stack" || kind === "queue") {
    const items = [...s.items];
    const add = kind === "stack" ? "push" : "enqueue";
    const take = kind === "stack" ? "pop" : "dequeue";
    if (op === add) {
      if (args.length !== 1) return { error: `${add} needs one value` };
      items.push(args[0]);
      return { state: { items }, text: `${add} ${args[0]}: it goes on the ${kind === "stack" ? "top" : "back"}.`, touched: items.length - 1 };
    }
    if (op === take) {
      if (!items.length) return { state: s, text: `${take} on an empty ${kind}: underflow! Nothing to remove.`, warn: true };
      const v = kind === "stack" ? items.pop() : items.shift();
      return { state: { items }, text: `${take} → ${v}, the ${kind === "stack" ? "most recently added" : "oldest"} item.`, removed: v };
    }
    if (op === "peek") return { state: s, text: items.length ? `peek → ${kind === "stack" ? items.at(-1) : items[0]} (not removed).` : "peek on an empty structure: nothing there.", touched: kind === "stack" ? items.length - 1 : 0 };
    return { error: `${STRUCTURES[kind].name} knows ${STRUCTURES[kind].ops.join(", ")}` };
  }
  if (kind === "bst") {
    const v = num(args);
    if (v === null) return { error: "use a single whole number, like insert 8" };
    const path = [];
    if (op === "insert") {
      const exists = bstFind(s.root, v, []);
      const root = bstInsert(s.root, v, path);
      return { state: { root }, text: exists ? `${v} is already in the tree; BSTs here keep values unique.` : path.length ? `Compare with ${path.join(" → ")}, then attach ${v} as a new leaf.` : `${v} becomes the root.`, path, touched: v };
    }
    if (op === "search") {
      const found = bstFind(s.root, v, path);
      return { state: s, text: `${found ? "Found" : "Not found"} after ${path.length} comparison${path.length === 1 ? "" : "s"}: ${path.join(" → ") || "empty tree"}.`, path, touched: found ? v : null, warn: !found };
    }
    if (op === "delete") {
      const info = {};
      const root = bstDelete(s.root, v, info);
      return { state: { root }, text: info.found ? `Delete ${v}: it has ${info.case}.` : `${v} isn't in the tree.`, warn: !info.found };
    }
    return { error: "BST knows insert x, search x, delete x" };
  }
  const buckets = s.buckets.map((b) => [...b]);
  const key = args[0];
  if (!key) return { error: "give a key" };
  const h = hashKey(key);
  const chain = buckets[h.value];
  const at = chain.findIndex((e) => e.key === key);
  if (op === "put") {
    if (args.length !== 2) return { error: "use put key value" };
    const collision = at === -1 && chain.length > 0;
    if (at >= 0) chain[at] = { key, value: args[1] };
    else chain.push({ key, value: args[1] });
    return { state: { buckets }, text: `hash(${key}) = ${h.how} = ${h.value}. ${at >= 0 ? "Key exists: update its value." : collision ? `Collision! Bucket ${h.value} already holds ${chain.length - 1} key(s); chain it.` : "Empty bucket: store it."}`, bucket: h.value, warn: collision };
  }
  if (op === "get") return { state: s, text: `hash(${key}) = ${h.value}. ${at >= 0 ? `Walk the chain: found ${key} → ${chain[at].value}${at ? ` after ${at + 1} checks` : ""}.` : "Not in that bucket's chain, so the key doesn't exist."}`, bucket: h.value, warn: at < 0 };
  if (op === "remove") {
    if (at >= 0) chain.splice(at, 1);
    return { state: { buckets }, text: `hash(${key}) = ${h.value}. ${at >= 0 ? `Removed ${key} from bucket ${h.value}.` : "Nothing to remove."}`, bucket: h.value, warn: at < 0 };
  }
  return { error: "Hash table knows put key value, get key, remove key" };
}
