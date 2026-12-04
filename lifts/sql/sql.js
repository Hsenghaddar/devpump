// A tiny SQL engine for teaching. Supports:
//   SELECT [DISTINCT] items FROM t [alias]
//   [ [INNER|LEFT|RIGHT|FULL] [OUTER] JOIN t2 [alias] ON a = b ]
//   [WHERE cond (AND|OR cond)*]  [GROUP BY col]  [ORDER BY col [ASC|DESC]]  [LIMIT n]
// items: *, columns, COUNT(*), COUNT/SUM/AVG/MIN/MAX(col), with optional AS.
// Every stage is recorded so the lesson can replay it.

/* ---------- tables ---------- */

/** Parse blocks like "students(id, name)\n1, Sam\n…" separated by blank lines. */
export function parseTables(text) {
  const blocks = text.trim().split(/\n\s*\n/);
  const tables = {};
  for (const block of blocks) {
    const lines = block.split("\n").map((l) => l.trim()).filter(Boolean);
    if (!lines.length) continue;
    const head = lines[0].match(/^(\w+)\s*\(([^)]*)\)$/);
    if (!head) return { ok: false, error: `Start each table with a header like students(id, name, major_id). Got: ${lines[0]}` };
    const [, name, colText] = head;
    const cols = colText.split(",").map((c) => c.trim()).filter(Boolean);
    if (!cols.length) return { ok: false, error: `${name} has no columns.` };
    const rows = [];
    for (const [i, l] of lines.slice(1).entries()) {
      const cells = l.split(",").map((c) => c.trim());
      if (cells.length !== cols.length) return { ok: false, error: `${name}, row ${i + 1}: expected ${cols.length} values, got ${cells.length}.` };
      rows.push(Object.fromEntries(cols.map((c, k) => [c, parseValue(cells[k])])));
    }
    tables[name.toLowerCase()] = { name, cols, rows };
  }
  if (!Object.keys(tables).length) return { ok: false, error: "Add at least one table." };
  return { ok: true, tables };
}

function parseValue(v) {
  if (/^null$/i.test(v) || v === "") return null;
  if (/^-?\d+(\.\d+)?$/.test(v)) return Number(v);
  return v.replace(/^'(.*)'$/, "$1");
}

/* ---------- tokenizer + parser ---------- */

const KEYWORDS = ["select", "distinct", "from", "join", "inner", "left", "right", "full", "outer", "on", "where", "and", "or", "group", "by", "order", "asc", "desc", "limit", "as", "is", "not", "null"];

function tokenize(src) {
  const re = /\s*(?:(\d+(?:\.\d+)?)|'((?:[^']|'')*)'|(<=|>=|<>|!=|[=<>(),.*;])|([A-Za-z_]\w*))/y;
  const out = [];
  let m;
  re.lastIndex = 0;
  while (re.lastIndex < src.length) {
    const at = re.lastIndex;
    if (!(m = re.exec(src))) {
      if (/^\s*$/.test(src.slice(at))) break;
      throw new Error(`Can't read the query near “${src.slice(at, at + 10).trim()}”.`);
    }
    if (m[1] !== undefined) out.push({ t: "num", v: Number(m[1]) });
    else if (m[2] !== undefined) out.push({ t: "str", v: m[2].replace(/''/g, "'") });
    else if (m[3] !== undefined) out.push({ t: "sym", v: m[3] });
    else if (KEYWORDS.includes(m[4].toLowerCase())) out.push({ t: "kw", v: m[4].toLowerCase() });
    else out.push({ t: "id", v: m[4] });
  }
  return out.filter((t) => !(t.t === "sym" && t.v === ";"));
}

export function parseQuery(src) {
  let toks;
  try {
    toks = tokenize(src);
  } catch (e) {
    return { ok: false, error: e.message };
  }
  let i = 0;
  const peek = (k = 0) => toks[i + k];
  const isKw = (v, k = 0) => peek(k)?.t === "kw" && peek(k).v === v;
  const isSym = (v) => peek()?.t === "sym" && peek().v === v;
  const fail = (msg) => {
    throw new Error(msg);
  };
  const expectKw = (v) => (isKw(v) ? i++ : fail(`Expected ${v.toUpperCase()} ${peek() ? `before “${peek().v}”` : "at the end"}.`));
  const ident = () => (peek()?.t === "id" ? toks[i++].v : fail(`Expected a name ${peek() ? `but found “${peek().v}”` : "at the end"}.`));
  const colRef = () => {
    const a = ident();
    if (isSym(".")) {
      i++;
      return { table: a, col: ident() };
    }
    return { table: null, col: a };
  };
  const value = () => {
    const t = peek();
    if (t?.t === "num" || t?.t === "str") {
      i++;
      return { lit: t.v };
    }
    if (isKw("null")) {
      i++;
      return { lit: null };
    }
    return colRef();
  };

  try {
    expectKw("select");
    const distinct = isKw("distinct") ? (i++, true) : false;
    const items = [];
    do {
      if (items.length) i++;
      if (isSym("*")) {
        i++;
        items.push({ star: true });
        continue;
      }
      let item;
      const fn = peek()?.t === "id" && /^(count|sum|avg|min|max)$/i.test(peek().v) && peek(1)?.v === "(" ? peek().v.toUpperCase() : null;
      if (fn) {
        i += 2;
        const arg = isSym("*") ? (i++, "*") : colRef();
        if (!isSym(")")) fail(`Missing ) after ${fn}(`);
        i++;
        item = { agg: fn, arg };
      } else item = { ref: colRef() };
      if (isKw("as")) {
        i++;
        item.alias = ident();
      }
      items.push(item);
    } while (isSym(","));

    expectKw("from");
    const from = { table: ident(), alias: null };
    if (peek()?.t === "id") from.alias = ident();

    let join = null;
    const jt = ["inner", "left", "right", "full"].find((k) => isKw(k));
    if (jt || isKw("join")) {
      if (jt) i++;
      if (isKw("outer")) i++;
      expectKw("join");
      join = { type: (jt ?? "inner").toUpperCase(), table: ident(), alias: null };
      if (peek()?.t === "id") join.alias = ident();
      expectKw("on");
      const l = colRef();
      if (!isSym("=")) fail("This engine supports ON a = b joins.");
      i++;
      join.on = { left: l, right: colRef() };
    }

    let where = null;
    if (isKw("where")) {
      i++;
      const cond = () => {
        const left = colRef();
        if (isKw("is")) {
          i++;
          const not = isKw("not") ? (i++, true) : false;
          expectKw("null");
          return { left, op: not ? "IS NOT NULL" : "IS NULL" };
        }
        const op = peek()?.t === "sym" && ["=", "!=", "<>", "<", ">", "<=", ">="].includes(peek().v) ? toks[i++].v : fail("Expected a comparison like =, <, >= or IS NULL.");
        return { left, op: op === "<>" ? "!=" : op, right: value() };
      };
      const and = () => {
        let c = cond();
        while (isKw("and")) {
          i++;
          c = { and: [c, cond()] };
        }
        return c;
      };
      where = and();
      while (isKw("or")) {
        i++;
        where = { or: [where, and()] };
      }
    }

    let groupBy = null;
    if (isKw("group")) {
      i++;
      expectKw("by");
      groupBy = colRef();
    }
    let orderBy = null;
    if (isKw("order")) {
      i++;
      expectKw("by");
      orderBy = { ref: colRef(), dir: "ASC" };
      if (isKw("asc") || isKw("desc")) orderBy.dir = toks[i++].v.toUpperCase();
    }
    let limit = null;
    if (isKw("limit")) {
      i++;
      if (peek()?.t !== "num") fail("LIMIT needs a number.");
      limit = toks[i++].v;
    }
    if (i < toks.length) fail(`Unexpected “${peek().v}”. Supported: SELECT … FROM … [JOIN … ON …] [WHERE] [GROUP BY] [ORDER BY] [LIMIT].`);
    return { ok: true, q: { distinct, items, from, join, where, groupBy, orderBy, limit } };
  } catch (e) {
    return { ok: false, error: e.message };
  }
}

/* ---------- execution ---------- */

const showVal = (v) => (v === null || v === undefined ? "NULL" : typeof v === "string" ? `'${v}'` : String(v));
export const fmt = (v) => (v === null || v === undefined ? "NULL" : String(v));
export const refText = (r) => (r.table ? `${r.table}.${r.col}` : r.col);

function qualify(rows, name, cols) {
  return rows.map((row) => Object.fromEntries(cols.map((c) => [`${name}.${c}`, row[c]])));
}

/** Find the qualified key for a column reference. */
function keyFor(ref, keys, scope) {
  if (ref.table) {
    const t = scope[ref.table.toLowerCase()];
    if (!t) throw new Error(`Unknown table or alias “${ref.table}”.`);
    const k = `${t}.${ref.col}`;
    if (!keys.includes(k)) throw new Error(`${ref.table} has no column “${ref.col}”.`);
    return k;
  }
  const hits = keys.filter((k) => k.split(".")[1] === ref.col);
  if (!hits.length) throw new Error(`No column called “${ref.col}”.`);
  if (hits.length > 1) throw new Error(`“${ref.col}” is ambiguous (${hits.join(", ")}). Prefix it with a table name.`);
  return hits[0];
}

function compare(a, op, b) {
  if (a === null || b === null) return null; // UNKNOWN
  switch (op) {
    case "=":
      return a === b;
    case "!=":
      return a !== b;
    case "<":
      return a < b;
    case ">":
      return a > b;
    case "<=":
      return a <= b;
    case ">=":
      return a >= b;
  }
}

/**
 * Execute a parsed query. Returns { ok, stages: { from, join, where, group, select, order, limit }, result: { cols, rows } } or { ok:false, error }.
 */
export function execute(q, tables) {
  try {
    const t1 = tables[q.from.table.toLowerCase()];
    if (!t1) throw new Error(`No table called “${q.from.table}”. Tables: ${Object.values(tables).map((t) => t.name).join(", ")}.`);
    const n1 = q.from.alias ?? t1.name;
    const scope = { [n1.toLowerCase()]: n1, [t1.name.toLowerCase()]: n1 };
    let rows = qualify(t1.rows, n1, t1.cols);
    let keys = t1.cols.map((c) => `${n1}.${c}`);
    const stages = { from: { table: t1.name, alias: n1, keys: [...keys], rows: [...rows] } };

    if (q.join) {
      const t2 = tables[q.join.table.toLowerCase()];
      if (!t2) throw new Error(`No table called “${q.join.table}”.`);
      const n2 = q.join.alias ?? t2.name;
      if (n2.toLowerCase() === n1.toLowerCase()) throw new Error("Give the two tables different aliases.");
      scope[n2.toLowerCase()] = n2;
      if (!scope[t2.name.toLowerCase()]) scope[t2.name.toLowerCase()] = n2;
      const right = qualify(t2.rows, n2, t2.cols);
      const rkeys = t2.cols.map((c) => `${n2}.${c}`);
      const allKeys = [...keys, ...rkeys];
      let lk = keyFor(q.join.on.left, allKeys, scope);
      let rk = keyFor(q.join.on.right, allKeys, scope);
      if (lk.startsWith(`${n2}.`)) [lk, rk] = [rk, lk];
      const nullL = Object.fromEntries(keys.map((k) => [k, null]));
      const nullR = Object.fromEntries(rkeys.map((k) => [k, null]));
      const out = [];
      const perLeft = [];
      const rightUsed = new Set();
      rows.forEach((l, li) => {
        const matches = [];
        right.forEach((r, ri) => {
          if (compare(l[lk], "=", r[rk]) === true) {
            matches.push(ri);
            rightUsed.add(ri);
            out.push({ ...l, ...r, _src: [li, ri] });
          }
        });
        if (!matches.length && (q.join.type === "LEFT" || q.join.type === "FULL")) out.push({ ...l, ...nullR, _src: [li, null] });
        perLeft.push({ li, value: l[lk], matches });
      });
      const rightOnly = right.map((_, ri) => ri).filter((ri) => !rightUsed.has(ri));
      if (q.join.type === "RIGHT" || q.join.type === "FULL") rightOnly.forEach((ri) => out.push({ ...nullL, ...right[ri], _src: [null, ri] }));
      stages.join = { type: q.join.type, table: t2.name, alias: n2, lk, rk, perLeft, rightOnly, right, rkeys, rows: out };
      rows = out;
      keys = allKeys;
    }

    if (q.where) {
      const evalCond = (c, row) => {
        if (c.and) {
          const a = evalCond(c.and[0], row);
          const b = evalCond(c.and[1], row);
          return a === false || b === false ? false : a === null || b === null ? null : true;
        }
        if (c.or) {
          const a = evalCond(c.or[0], row);
          const b = evalCond(c.or[1], row);
          return a === true || b === true ? true : a === null || b === null ? null : false;
        }
        const left = row[keyFor(c.left, keys, scope)];
        if (c.op === "IS NULL") return left === null;
        if (c.op === "IS NOT NULL") return left !== null;
        const right = "lit" in c.right ? c.right.lit : row[keyFor(c.right, keys, scope)];
        return compare(left, c.op, right);
      };
      const checks = rows.map((row) => ({ row, result: evalCond(q.where, row) }));
      stages.where = { text: condText(q.where), checks };
      rows = checks.filter((c) => c.result === true).map((c) => c.row);
    }

    const hasAgg = q.items.some((it) => it.agg);
    let outCols;
    let outRows;
    if (q.groupBy || hasAgg) {
      const gk = q.groupBy ? keyFor(q.groupBy, keys, scope) : null;
      const groups = new Map();
      for (const row of rows) {
        const g = gk ? row[gk] : "all";
        if (!groups.has(g)) groups.set(g, []);
        groups.get(g).push(row);
      }
      if (!gk && !groups.size) groups.set("all", []);
      for (const it of q.items) {
        if (it.star) throw new Error("SELECT * can't be used with GROUP BY or aggregates.");
        if (it.ref && (!gk || keyFor(it.ref, keys, scope) !== gk)) throw new Error(`${refText(it.ref)} must be in GROUP BY or inside an aggregate like COUNT().`);
      }
      outCols = q.items.map((it) => it.alias ?? (it.agg ? `${it.agg}(${it.arg === "*" ? "*" : refText(it.arg)})` : refText(it.ref)));
      outRows = [...groups.entries()].map(([g, members]) =>
        q.items.map((it) => {
          if (it.ref) return g;
          if (it.arg === "*") return members.length;
          const vals = members.map((m) => m[keyFor(it.arg, keys, scope)]).filter((v) => v !== null);
          if (it.agg === "COUNT") return vals.length;
          if (!vals.length) return null;
          if (it.agg === "SUM") return vals.reduce((a, b) => a + b, 0);
          if (it.agg === "AVG") return Math.round((vals.reduce((a, b) => a + b, 0) / vals.length) * 100) / 100;
          if (it.agg === "MIN") return vals.reduce((a, b) => (b < a ? b : a));
          return vals.reduce((a, b) => (b > a ? b : a));
        })
      );
      stages.group = { key: gk, groups: [...groups.entries()].map(([g, m]) => ({ value: g, size: m.length })) };
    } else {
      const picks = q.items.flatMap((it) => (it.star ? keys.map((k) => ({ k, label: k })) : [{ k: keyFor(it.ref, keys, scope), label: it.alias ?? refText(it.ref) }]));
      outCols = picks.map((p) => p.label);
      outRows = rows.map((row) => picks.map((p) => row[p.k]));
      if (q.distinct) {
        const seen = new Set();
        outRows = outRows.filter((r) => {
          const k = JSON.stringify(r);
          return seen.has(k) ? false : seen.add(k);
        });
      }
    }
    stages.select = { cols: outCols, rows: outRows.map((r) => [...r]) };

    if (q.orderBy) {
      const label = refText(q.orderBy.ref);
      let idx = outCols.findIndex((c) => c === label || c.split(".")[1] === q.orderBy.ref.col || c === q.orderBy.ref.col);
      if (idx === -1) throw new Error(`ORDER BY ${label}: put that column in the SELECT list (this engine sorts the output).`);
      const dir = q.orderBy.dir === "DESC" ? -1 : 1;
      outRows = [...outRows].sort((a, b) => {
        if (a[idx] === b[idx]) return 0;
        if (a[idx] === null) return 1;
        if (b[idx] === null) return -1;
        return (a[idx] < b[idx] ? -1 : 1) * dir;
      });
      stages.order = { col: outCols[idx], dir: q.orderBy.dir };
    }
    if (q.limit !== null) {
      stages.limit = { n: q.limit, before: outRows.length };
      outRows = outRows.slice(0, q.limit);
    }
    return { ok: true, stages, result: { cols: outCols, rows: outRows } };
  } catch (e) {
    return { ok: false, error: e.message };
  }
}

function condText(c) {
  if (c.and) return `${condText(c.and[0])} AND ${condText(c.and[1])}`;
  if (c.or) return `(${condText(c.or[0])} OR ${condText(c.or[1])})`;
  if (c.op.startsWith("IS")) return `${refText(c.left)} ${c.op}`;
  return `${refText(c.left)} ${c.op} ${"lit" in c.right ? showVal(c.right.lit) : refText(c.right)}`;
}
