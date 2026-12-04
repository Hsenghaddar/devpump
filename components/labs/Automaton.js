"use client";

/**
 * Generic state diagram for DFAs and NFAs.
 * machine: { states, alphabet, start, accept, delta: { q: { sym: target | target[] } } }  ("" = ε)
 * layout:  { pos: { q: [x, y] }, bends?: { "from>to": number }, viewBox }
 * active:  array of highlighted states; edges: array of { from, to } to highlight.
 */
const INK = "#102a3a";
const HOT = "#0b6f9e";

export default function Automaton({ machine, layout, active = [], edges = [], verdict, caption, show }) {
  const visible = show ? new Set(show) : null;
  const isShown = (q) => !visible || visible.has(q);
  const groups = {};
  for (const from of machine.states) {
    for (const [sym, tgt] of Object.entries(machine.delta[from] ?? {})) {
      for (const to of [].concat(tgt)) {
        if (!isShown(from) || !isShown(to)) continue;
        const k = `${from}>${to}`;
        (groups[k] ??= { from, to, syms: [] }).syms.push(sym === "" ? "ε" : sym);
      }
    }
  }
  const R = 26;
  const hotEdge = (from, to) => edges.some((e) => e.from === from && e.to === to);
  const [sx, sy] = layout.pos[machine.start];

  return (
    <svg viewBox={layout.viewBox} className="mx-auto block h-auto w-full max-w-[640px]" role="img" aria-label={caption ?? `State diagram. Active: ${active.join(", ") || "none"}`}>
      <defs>
        {["ink", "hot"].map((k) => (
          <marker key={k} id={`auto-arrow-${k}`} viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
            <path d="M0,0 L10,5 L0,10 z" fill={k === "hot" ? HOT : INK} />
          </marker>
        ))}
      </defs>
      {isShown(machine.start) && (
        <>
          <line x1={sx - R - 42} y1={sy} x2={sx - R - 3} y2={sy} stroke={INK} strokeWidth={2.5} markerEnd="url(#auto-arrow-ink)" />
          <text x={sx - R - 44} y={sy - 8} fontSize="11" fontWeight="700" fill={INK}>
            start
          </text>
        </>
      )}

      {Object.values(groups).map(({ from, to, syms }) => {
        const hot = hotEdge(from, to);
        const [x1, y1] = layout.pos[from];
        const [x2, y2] = layout.pos[to];
        let d;
        let lx;
        let ly;
        if (from === to) {
          d = `M${x1 - 12},${y1 - R + 3} C${x1 - 38},${y1 - 88} ${x1 + 38},${y1 - 88} ${x1 + 12},${y1 - R + 3}`;
          lx = x1;
          ly = y1 - 74;
        } else {
          const dx = x2 - x1;
          const dy = y2 - y1;
          const len = Math.hypot(dx, dy);
          const ux = dx / len;
          const uy = dy / len;
          const bend = layout.bends?.[`${from}>${to}`] ?? 26;
          // perpendicular to the left of travel: opposite edges curve apart
          const px = uy;
          const py = -ux;
          const ax = x1 + ux * R;
          const ay = y1 + uy * R;
          const bx = x2 - ux * (R + 3);
          const by = y2 - uy * (R + 3);
          const cx = (x1 + x2) / 2 + px * bend * 2;
          const cy = (y1 + y2) / 2 + py * bend * 2;
          d = `M${ax},${ay} Q${cx},${cy} ${bx},${by}`;
          lx = 0.25 * ax + 0.5 * cx + 0.25 * bx;
          ly = 0.25 * ay + 0.5 * cy + 0.25 * by;
        }
        const label = syms.join(",");
        const w = 12 + label.length * 8;
        return (
          <g key={`${from}${to}`}>
            <path d={d} fill="none" stroke={hot ? HOT : INK} strokeWidth={hot ? 4 : 2} markerEnd={`url(#auto-arrow-${hot ? "hot" : "ink"})`} />
            <rect x={lx - w / 2} y={ly - 10} width={w} height={19} rx={4} fill={hot ? HOT : "#fff"} stroke={INK} strokeWidth={1.5} />
            <text x={lx} y={ly + 4} textAnchor="middle" fontSize="12" fontWeight="800" fill={hot ? "#fff" : INK} className="iso-text">
              {label}
            </text>
          </g>
        );
      })}

      {machine.states.filter(isShown).map((q) => {
        const [x, y] = layout.pos[q];
        const on = active.includes(q);
        const accepting = machine.accept.includes(q);
        const fill = on ? (verdict === undefined ? HOT : verdict ? "#198754" : "#dc3545") : "#fff";
        const label = layout.labels?.[q] ?? q;
        return (
          <g key={q}>
            <circle cx={x} cy={y} r={R} fill={fill} stroke={INK} strokeWidth={2.5} />
            {accepting && <circle cx={x} cy={y} r={R - 5} fill="none" stroke={on ? "#fff" : INK} strokeWidth={2} />}
            <text x={x} y={y + 5} textAnchor="middle" fontSize={label.length > 3 ? 11 : 14} fontWeight="800" fill={on ? "#fff" : INK} className="iso-text">
              {label}
            </text>
            {layout.sub?.[q] && (
              <text x={x} y={y + R + 16} textAnchor="middle" fontSize="11" fontWeight="700" fill="#4d6170" className="iso-text">
                {layout.sub[q]}
              </text>
            )}
          </g>
        );
      })}
    </svg>
  );
}

/** The input tape: consumed symbols are faded, the next one is marked. */
export function Tape({ input, consumed = -1, badIndex = -1 }) {
  if (!input) return <div className="font-mono text-sm text-muted">ε (the empty string: nothing to read)</div>;
  return (
    <div className="flex flex-wrap items-end gap-1" aria-label={`Input tape, ${Math.max(consumed, 0)} of ${input.length} symbols read`}>
      {[...input].map((c, i) => {
        const next = i === consumed;
        const bad = i === badIndex;
        return (
          <div key={i} className="flex flex-col items-center">
            <span className={`text-xs font-bold ${next ? "text-accent" : "text-transparent"}`} aria-hidden>
              ▼
            </span>
            <span
              className={`flex h-10 w-9 items-center justify-center rounded border-2 font-mono text-lg font-bold ${
                bad
                  ? "border-bad bg-[#f4a3a3] text-ink"
                  : consumed >= 0 && i < consumed
                    ? "border-ink/30 bg-panel-2 text-muted"
                    : next
                      ? "border-ink bg-[var(--cat-security)] text-ink"
                      : "border-ink bg-white text-ink"
              }`}
            >
              {c}
            </span>
            <span className="mt-0.5 font-mono text-[10px] text-muted">{i}</span>
          </div>
        );
      })}
    </div>
  );
}

/** Small transition table. cell = { from, symbol } to highlight. */
export function DeltaTable({ machine, cell, labels, title = "Transition table δ" }) {
  const name = (q) => labels?.[q] ?? q;
  return (
    <table className="w-full border-collapse text-center font-mono text-sm">
      <caption className="label-mono mb-2 text-left font-bold text-ink">{title}</caption>
      <thead>
        <tr>
          <th className="border-2 border-ink bg-panel-2 px-3 py-1.5">state</th>
          {machine.alphabet.map((a) => (
            <th key={a} className="border-2 border-ink bg-panel-2 px-3 py-1.5">
              {a === "" ? "ε" : a}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {machine.states.map((q) => (
          <tr key={q}>
            <th className="border-2 border-ink px-3 py-1.5 text-left">
              {q === machine.start && "→ "}
              {name(q)}
              {machine.accept.includes(q) && " *"}
            </th>
            {machine.alphabet.map((a) => {
              const hot = cell && cell.from === q && cell.symbol === a;
              const t = machine.delta[q]?.[a];
              return (
                <td key={a} className={`border-2 border-ink px-3 py-1.5 font-bold ${hot ? "bg-accent text-white" : ""}`}>
                  {Array.isArray(t) ? `{${t.join(", ")}}` : t ? name(t) : "∅"}
                </td>
              );
            })}
          </tr>
        ))}
      </tbody>
      <tfoot>
        <tr>
          <td colSpan={machine.alphabet.length + 1} className="pt-2 text-left font-sans text-xs text-muted">
            → start state · * accepting state
          </td>
        </tr>
      </tfoot>
    </table>
  );
}
