"use client";

// Isometric stage kit: soft 3D boxes, a laptop, animated flows and pill labels,
// drawn in SVG. Coordinates are in "iso space" (x, y on the floor, z up).

import { AnimatePresence, motion } from "framer-motion";

const COS = 0.866;
const SIN = 0.5;

/** Project an iso-space point to screen (SVG) coordinates. */
export const iso = (x, y, z = 0) => [(x - y) * COS, (x + y) * SIN - z];
const pts = (list) => list.map((p) => iso(...p).join(",")).join(" ");
const mix = (color, pct, base = "#ffffff") => `color-mix(in srgb, ${color} ${pct}%, ${base})`;

export const FLOW_COLORS = {
  request: "#1595d1", // ACM blue
  response: "#198754",
  handshake: "#198754",
  secret: "#54217b", // RHU purple
  danger: "#dc3545",
  info: "#0f9d9a", // teal, for the "data" stream
  muted: "#8a9ba6",
  backtrack: "#b86e00",
};

/** Center of a box's top face, handy as a flow anchor. */
export const topOf = (b) => iso(b.x + (b.w ?? 70) / 2, b.y + (b.d ?? 70) / 2, b.h ?? 50);
/** Point on the floor in front of a box (bottom-front corner area). */
export const frontOf = (b) => iso(b.x + (b.w ?? 70) / 2, b.y + (b.d ?? 70), (b.h ?? 50) / 2);

function Faces({ x, y, w, d, h, color, glow }) {
  const top = [
    [x, y, h],
    [x + w, y, h],
    [x + w, y + d, h],
    [x, y + d, h],
  ];
  const left = [
    [x, y + d, 0],
    [x + w, y + d, 0],
    [x + w, y + d, h],
    [x, y + d, h],
  ];
  const right = [
    [x + w, y, 0],
    [x + w, y + d, 0],
    [x + w, y + d, h],
    [x + w, y, h],
  ];
  const common = { strokeLinejoin: "round", strokeWidth: 1.4 };
  return (
    <>
      {glow && (
        <polygon
          points={pts(top)}
          style={{ fill: color, opacity: 0.22, filter: "blur(14px)" }}
          transform="translate(0,6)"
        />
      )}
      <polygon points={pts(left)} {...common} style={{ fill: mix(color, 30), stroke: mix(color, 70, "#102a3a") }} />
      <polygon points={pts(right)} {...common} style={{ fill: mix(color, 48), stroke: mix(color, 70, "#102a3a") }} />
      <polygon points={pts(top)} {...common} style={{ fill: mix(color, 12), stroke: mix(color, 70, "#102a3a") }} />
    </>
  );
}

/** A soft isometric cube with an icon and label on its top face. */
export function IsoBox({ x, y, w = 70, d = 70, h = 50, color = "#8a9ba6", label, sub, Icon, delay = 0, dim, glow }) {
  const [cx, cy] = iso(x + w / 2, y + d / 2, h);
  return (
    <motion.g
      initial={{ opacity: 0, y: -14 }}
      animate={{ opacity: dim ? 0.35 : 1, y: 0 }}
      exit={{ opacity: 0 }}
      transition={{ delay, duration: 0.5, ease: "easeOut" }}
    >
      <Faces x={x} y={y} w={w} d={d} h={h} color={color} glow={glow} />
      {Icon && <Icon x={cx - 8} y={cy - (label ? 20 : 8)} width={16} height={16} color="#102a3a" strokeWidth={1.8} />}
      {label && (
        <text x={cx} y={cy + 8} textAnchor="middle" className="iso-text" fontSize="11" fontWeight="700" fill="#102a3a">
          {label}
        </text>
      )}
      {sub && (
        <text x={cx} y={cy + 19} textAnchor="middle" className="iso-text" fontSize="8.5" fill="#667985">
          {sub}
        </text>
      )}
    </motion.g>
  );
}

/** A laptop sitting on a platform, the "you" of most scenes. */
export function IsoLaptop({ x, y, delay = 0, screen = "#1595d1" }) {
  // platform
  const P = { x: x - 25, y: y - 25, w: 130, d: 130, h: 14 };
  const kb = { x: x + 5, y: y + 10, w: 70, d: 60 };
  const base = P.h;
  // screen hinged on the back edge of the keyboard (y = kb.y), standing up
  const sx = kb.x + 4;
  const sw = kb.w - 8;
  const sh = 52;
  const screenPts = pts([
    [sx, kb.y, base + 5],
    [sx + sw, kb.y, base + 5],
    [sx + sw, kb.y - 8, base + 5 + sh],
    [sx, kb.y - 8, base + 5 + sh],
  ]);
  const inner = (u0, u1, v0, v1) =>
    pts([
      [sx + sw * u0, kb.y - 8 * v0, base + 5 + sh * v0],
      [sx + sw * u1, kb.y - 8 * v0, base + 5 + sh * v0],
      [sx + sw * u1, kb.y - 8 * v1, base + 5 + sh * v1],
      [sx + sw * u0, kb.y - 8 * v1, base + 5 + sh * v1],
    ]);
  return (
    <motion.g initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ delay, duration: 0.5 }}>
      <Faces {...P} color="#8a9ba6" />
      <Faces x={kb.x} y={kb.y} w={kb.w} d={kb.d} h={base + 5} color="#b8c7d0" />
      <polygon points={screenPts} strokeLinejoin="round" strokeWidth={1.4} style={{ fill: "#102a3a", stroke: "#334b59" }} />
      <polygon points={inner(0.1, 0.9, 0.12, 0.88)} style={{ fill: "#eaf6fc" }} />
      <polygon points={inner(0.18, 0.82, 0.55, 0.75)} style={{ fill: screen }} />
      <polygon points={inner(0.18, 0.6, 0.3, 0.42)} style={{ fill: screen, opacity: 0.6 }} />
    </motion.g>
  );
}

/** Rounded pill label, optionally with an icon. */
export function Pill({ x, y, text, color = "#334b59", Icon, delay = 0 }) {
  const w = text.length * 6.1 + (Icon ? 32 : 20);
  return (
    <motion.g initial={{ opacity: 0, scale: 0.8 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay, duration: 0.3 }}>
      <rect x={x - w / 2} y={y - 10} width={w} height={20} rx={10} style={{ fill: "#ffffff", stroke: color, strokeOpacity: 0.7, filter: "drop-shadow(0 2px 4px rgba(16,42,58,0.08))" }} />
      {Icon && <Icon x={x - w / 2 + 8} y={y - 6} width={12} height={12} color={color} strokeWidth={2} />}
      <text
        x={x + (Icon ? 7 : 0)}
        y={y + 3.5}
        textAnchor="middle"
        className="iso-text"
        fontSize="10"
        fontWeight="600"
        fill="#102a3a"
      >
        {text}
      </text>
    </motion.g>
  );
}

/**
 * An animated dashed connection between two screen points, with a travelling dot.
 * kind picks the color (request / response / secret / danger...). bend curves it.
 */
export function Flow({ from, to, kind = "request", label, labelIcon, delay = 0, bend = 0, dur = 1.8, dot = true, labelAt = 0.5 }) {
  const color = FLOW_COLORS[kind] ?? kind;
  const [x1, y1] = from;
  const [x2, y2] = to;
  // control point: perpendicular offset from the midpoint
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len = Math.hypot(dx, dy) || 1;
  const cx = (x1 + x2) / 2 + (-dy / len) * bend;
  const cy = (y1 + y2) / 2 + (dx / len) * bend;
  const d = `M${x1},${y1} Q${cx},${cy} ${x2},${y2}`;
  const t = labelAt;
  const lx = (1 - t) ** 2 * x1 + 2 * (1 - t) * t * cx + t ** 2 * x2;
  const ly = (1 - t) ** 2 * y1 + 2 * (1 - t) * t * cy + t ** 2 * y2;
  return (
    <motion.g initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay, duration: 0.4 }}>
      <path d={d} fill="none" stroke={color} strokeWidth={1.6} strokeDasharray="5 5" className="flow-dash" markerEnd={`url(#arrow-${kind})`} />
      {dot && (
        <circle r={4} fill={color} stroke="#ffffff" strokeWidth={1.5}>
          <animateMotion dur={`${dur}s`} repeatCount="indefinite" path={d} begin={`${delay}s`} />
        </circle>
      )}
      {label && <Pill x={lx} y={ly} text={label} color={color} Icon={labelIcon} delay={delay + 0.2} />}
    </motion.g>
  );
}

/** SVG wrapper with arrow markers for every flow kind. */
export function IsoScene({ viewBox, children, className = "" }) {
  return (
    <svg viewBox={viewBox} className={`mx-auto block h-auto w-full max-w-[860px] overflow-visible ${className}`}>
      <defs>
        {Object.entries(FLOW_COLORS).map(([k, c]) => (
          <marker key={k} id={`arrow-${k}`} viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
            <path d="M0,0 L10,5 L0,10 z" fill={c} />
          </marker>
        ))}
      </defs>
      {children}
    </svg>
  );
}

/**
 * A lesson "world": one isometric scene that grows step by step, like itlead's lessons.
 * Pieces that already exist stay put; new pieces animate in and glow for the step they appear.
 *
 * nodes: [{ id, from, until?, kind: "box" | "laptop" | "pill", props: object | (step) => object }]
 * flows: [{ id, at: number[] | (step) => boolean, props }]
 */
export function World({ step, nodes, flows = [], viewBox }) {
  const visible = (n) => step >= n.from && (n.until == null || step <= n.until);
  const resolve = (p) => (typeof p === "function" ? p(step) : p);
  const isOn = (f) => (typeof f.at === "function" ? f.at(step) : f.at.includes(step));
  return (
    <IsoScene viewBox={viewBox}>
      <AnimatePresence>
        {nodes.filter(visible).map((n) => {
          const fresh = n.from === step;
          const props = { ...resolve(n.props), delay: fresh ? 0.15 : 0 };
          if (n.kind === "laptop") return <IsoLaptop key={n.id} {...props} />;
          if (n.kind === "pill") return <Pill key={`${n.id}-${step}`} {...props} delay={0.5} />;
          return <IsoBox key={n.id} {...props} glow={props.glow ?? fresh} />;
        })}
      </AnimatePresence>
      {flows.filter(isOn).map((f) => (
        <Flow key={`${f.id}-${step}`} {...f.props} delay={(f.props.delay ?? 0) + 0.35} />
      ))}
    </IsoScene>
  );
}
