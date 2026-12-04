"use client";

import { useMemo, useState } from "react";
import { CircleDot, KeyRound, MoveRight, Server } from "lucide-react";
import SystemShell, { NumberField, Panel, inputCls } from "@/components/labs/SystemShell";
import { modAssign, moved, parseList, ringAssign } from "./sims";

const NODE_COLORS = ["#1595d1", "#bd9fe0", "#f2c35e", "#7fd3c7", "#f4a27a", "#a8d672"];

function Ring({ nodes, keys, ring, movedKeys = [], newNode, showKeys = true }) {
  const C = 170;
  const R = 120;
  // round so server and browser produce identical SVG (no hydration mismatch)
  const pt = (deg, r = R) => [C + r * Math.sin((deg * Math.PI) / 180), C - r * Math.cos((deg * Math.PI) / 180)].map((v) => Math.round(v * 100) / 100);
  const color = (n) => NODE_COLORS[nodes.indexOf(n) % NODE_COLORS.length];
  return (
    <svg viewBox="0 0 340 340" className="mx-auto block h-auto w-full max-w-[400px]" role="img" aria-label="Hash ring">
      <circle cx={C} cy={C} r={R} fill="none" stroke="#102a3a" strokeWidth={3} />
      {ring.points.map((p, i) => {
        const [x, y] = pt(p.pos);
        return <rect key={i} x={x - 7} y={y - 7} width={14} height={14} rx={3} fill={color(p.node)} stroke="#102a3a" strokeWidth={p.node === newNode ? 3.5 : 2} />;
      })}
      {showKeys &&
        keys.map((k) => {
          const [x, y] = pt(ring.keyPos[k], R - 24);
          const mv = movedKeys.includes(k);
          return (
            <g key={k}>
              <circle cx={x} cy={y} r={mv ? 6 : 4.5} fill={color(ring.map[k])} stroke={mv ? "#dc3545" : "#102a3a"} strokeWidth={mv ? 2.5 : 1.2} />
            </g>
          );
        })}
      {nodes.map((n, i) => (
        <g key={n}>
          <rect x={C - 44} y={C - 40 + i * 18} width={12} height={12} rx={2} fill={color(n)} stroke="#102a3a" strokeWidth={1.5} />
          <text x={C - 28} y={C - 30 + i * 18} fontSize="11" fontWeight="800" fill="#102a3a" className="iso-text">
            {n}: {keys.filter((k) => ring.map[k] === n).length} keys
          </text>
        </g>
      ))}
    </svg>
  );
}

function buildLesson({ nodes, keys, vnodes, newNode }) {
  const grown = [...nodes, newNode];
  const before = ringAssign(nodes, keys, 1);
  const after = ringAssign(grown, keys, 1);
  const beforeV = ringAssign(nodes, keys, vnodes);
  const afterV = ringAssign(grown, keys, vnodes);
  const modBefore = modAssign(nodes, keys);
  const modAfter = modAssign(grown, keys);
  const modMoved = moved(modBefore, modAfter);
  const ringMoved = moved(before.map, after.map);
  const vMoved = moved(beforeV.map, afterV.map);
  const pct = (n) => `${Math.round((n / keys.length) * 100)}%`;
  const counts = (ring, ns) => ns.map((n) => keys.filter((k) => ring.map[k] === n).length);
  const steps = [];
  const metas = [];
  const add = (world, meta, step) => {
    steps.push({ ...step, world });
    metas.push(meta);
  };
  add(<Ring nodes={nodes} keys={keys} ring={before} showKeys={false} />, { servers: nodes.length }, {
    label: "mod N",
    tag: "problem",
    title: "hash(key) mod N breaks when N changes",
    body: `The obvious way to spread ${keys.length} keys over ${nodes.length} cache servers is server = hash(key) mod ${nodes.length}. Add one server and almost every key's answer changes: ${modMoved.length} of ${keys.length} keys (${pct(modMoved.length)}) would move, so the cache is suddenly empty.`,
    keyIdea: "Changing the number of servers shouldn't reshuffle everything.",
    changes: [`mod ${nodes.length} → mod ${grown.length}: ${modMoved.length} keys move`],
  });
  add(<Ring nodes={nodes} keys={keys} ring={before} showKeys={false} />, { servers: nodes.length }, {
    label: "Ring",
    tag: "concept",
    title: "Put servers on a circle",
    body: "Hash each server's name to a position on a ring (0–359° here). The squares are servers.",
    changes: before.points.map((p) => `${p.node} at ${p.pos}°`),
  });
  add(<Ring nodes={nodes} keys={keys} ring={before} />, { servers: nodes.length, keys: keys.length }, {
    label: "Keys",
    tag: "try it",
    title: "Each key goes to the next server clockwise",
    body: "Hash the key to a position too, then walk clockwise until you hit a server. Dots are keys, coloured by the server that owns them.",
    changes: nodes.map((n, i) => `${n}: ${counts(before, nodes)[i]} keys`),
  });
  add(<Ring nodes={grown} keys={keys} ring={after} movedKeys={ringMoved} newNode={newNode} />, { servers: grown.length, keys: keys.length, moved: ringMoved.length }, {
    label: `Add ${newNode}`,
    tag: "try it",
    title: `Add ${newNode}: only ${ringMoved.length} keys move (${pct(ringMoved.length)})`,
    body: `${newNode} lands somewhere on the ring and takes over only the arc just before it. Every key that moves (red outline) moves to ${newNode}; nothing else is disturbed. Compare that with ${modMoved.length} keys for mod N.`,
    keyIdea: `On average, adding a server moves about 1/${grown.length} of the keys.`,
    changes: [`Ring: ${ringMoved.length} moved`, `mod N: ${modMoved.length} moved`],
  });
  const spread = (c) => `${Math.min(...c)}–${Math.max(...c)}`;
  add(<Ring nodes={grown} keys={keys} ring={afterV} movedKeys={vMoved} newNode={newNode} />, { servers: grown.length, keys: keys.length, moved: vMoved.length }, {
    label: "Virtual nodes",
    tag: "concept",
    title: `Virtual nodes: ${vnodes} spots per server`,
    body: `With one spot each, arcs are uneven: servers held ${spread(counts(after, grown))} keys. Giving each server ${vnodes} positions evens it out (${spread(counts(afterV, grown))} keys each) and spreads a new server's takeover across the ring.`,
    changes: [`1 spot each: ${spread(counts(after, grown))} keys per server`, `${vnodes} spots each: ${spread(counts(afterV, grown))} keys per server`],
  });
  add(<Ring nodes={grown} keys={keys} ring={afterV} />, { servers: grown.length, keys: keys.length }, {
    label: "Recap",
    tag: "recap",
    title: "Where you'll see it",
    body: "Distributed caches (Memcached clients), databases like Cassandra and DynamoDB, and load balancers that need sticky routing all use consistent hashing so they can add or lose machines without a stampede.",
    changes: ["Servers and keys on one ring", "Clockwise to the next server", "Add/remove moves ~1/N of keys", "Virtual nodes balance the load"],
  });
  return {
    lesson: {
      crumb: "Gym floor / Consistent hashing",
      title: "How Consistent Hashing Avoids a Reshuffle",
      subtitle: `${keys.length} keys on ${nodes.length} servers, then add ${newNode}.`,
      minutes: 8,
      level: "Advanced",
      legend: [
        { color: "#1595d1", label: "server / key colour = owner" },
        { color: "#dc3545", label: "moved key" },
      ],
      learn: [
        { text: "Why mod N fails", step: 0 },
        { text: "How the ring assigns keys", step: 2 },
        { text: "Why adding a server moves few keys", step: 3 },
        { text: "What virtual nodes fix", step: 4 },
      ],
      world: (i) => steps[i].world,
    },
    steps: steps.map(({ world, ...s }, i) => {
      const m = metas[i];
      return {
        ...s,
        chips: [
          { Icon: Server, label: "Servers", value: String(m.servers), highlight: true },
          { Icon: KeyRound, label: "Keys", value: m.keys === undefined ? null : String(m.keys) },
          { Icon: MoveRight, label: "Keys moved", value: m.moved === undefined ? null : `${m.moved} (${pct(m.moved)})`, tone: "bad" },
          { Icon: CircleDot, label: "mod N moved", value: `${modMoved.length} (${pct(modMoved.length)})` },
        ],
      };
    }),
  };
}

export default function ConsistentHashingLesson({ lesson }) {
  const [nodesText, setNodesText] = useState("cache-a, cache-b, cache-c");
  const [newNode, setNewNode] = useState("cache-d");
  const [keyCount, setKeyCount] = useState(40);
  const [vnodes, setVnodes] = useState(8);
  const parsed = useMemo(() => parseList(nodesText, 6), [nodesText]);
  const keys = useMemo(() => Array.from({ length: keyCount }, (_, i) => `user:${i + 1}`), [keyCount]);
  const nodes = useMemo(() => (parsed.ok ? parsed.items : []), [parsed]);
  const dup = parsed.ok && (new Set(nodes).size !== nodes.length || nodes.includes(newNode.trim()));
  const error = !parsed.ok ? parsed.error : dup ? "Server names must be unique (including the new one)." : !newNode.trim() ? "Name the server to add." : null;
  const built = useMemo(() => (error ? null : buildLesson({ nodes, keys, vnodes, newNode: newNode.trim() })), [error, nodes, keys, vnodes, newNode]);
  const ring = useMemo(() => (error ? null : ringAssign(nodes, keys, vnodes)), [error, nodes, keys, vnodes]);

  return (
    <SystemShell lesson={lesson} built={built} disabledReason={error} resetKey={`${nodesText}|${newNode}|${keyCount}|${vnodes}`}>
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)]">
        <Panel title="Servers and keys">
          <label className="block text-sm font-semibold text-ink">
            Servers (up to 6)
            <input value={nodesText} onChange={(e) => setNodesText(e.target.value)} spellCheck={false} className={`mt-1 ${inputCls}`} />
          </label>
          <label className="mt-3 block text-sm font-semibold text-ink">
            Server to add
            <input value={newNode} onChange={(e) => setNewNode(e.target.value)} spellCheck={false} className={`mt-1 ${inputCls}`} />
          </label>
          <div className="mt-3 grid grid-cols-2 gap-3">
            <NumberField label="Keys" value={keyCount} onChange={setKeyCount} min={5} max={120} />
            <NumberField label="Virtual nodes each" value={vnodes} onChange={setVnodes} min={1} max={20} />
          </div>
          {error && (
            <p role="alert" className="brut-sm mt-3 bg-[#f4a3a3] px-3 py-2 text-sm font-semibold text-ink">
              {error}
            </p>
          )}
        </Panel>
        <Panel title="Hash ring">
          {ring && <Ring nodes={nodes} keys={keys} ring={ring} />}
          {!error && (
            <p className="mt-2 text-sm text-body">
              Adding {newNode}: ring moves <strong className="text-ink">{moved(ringAssign(nodes, keys, vnodes).map, ringAssign([...nodes, newNode], keys, vnodes).map).length}</strong> keys, mod N moves{" "}
              <strong className="text-ink">{moved(modAssign(nodes, keys), modAssign([...nodes, newNode], keys)).length}</strong>.
            </p>
          )}
        </Panel>
      </div>
    </SystemShell>
  );
}
