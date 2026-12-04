"use client";

import { useMemo, useState } from "react";
import { Database, Globe, Handshake, Lock, Send, Server, ShieldCheck, Timer, User } from "lucide-react";
import LiftShell from "@/components/LiftShell";
import { World, iso } from "@/components/iso";
import { getLift } from "@/lib/lifts";
import { METHODS, STATUS, analyze, statusClass } from "./http";

const PRESETS = {
  "Simple GET": { method: "GET", urlText: "https://api.shop.example/products?page=2", headersText: "Accept: application/json", body: "", status: 200 },
  "JSON POST": { method: "POST", urlText: "https://api.shop.example/orders", headersText: "Content-Type: application/json", body: '{ "productId": 7, "qty": 2 }', status: 201 },
  "With a token": { method: "GET", urlText: "https://api.shop.example/me", headersText: "Authorization: Bearer eyJhbGci…", body: "", status: 200 },
  "DELETE": { method: "DELETE", urlText: "https://api.shop.example/orders/42", headersText: "", body: "", status: 204 },
  "Not found": { method: "GET", urlText: "https://api.shop.example/prodcts", headersText: "", body: "", status: 404 },
};
const DEFAULT_SERVER = { allowOrigin: "https://shop.example", allowMethods: "GET, POST, PUT, DELETE", allowHeaders: "Content-Type", allowCredentials: false };

function Raw({ text, title }) {
  return (
    <div>
      {title && <div className="label-mono mb-1 font-bold text-ink">{title}</div>}
      <pre className="thin-scroll overflow-x-auto rounded-md border-2 border-ink bg-[#102a3a] p-3 font-mono text-xs leading-relaxed text-[#cfe9f7]">{text}</pre>
    </div>
  );
}

function UrlParts({ parts }) {
  const cells = [
    ["scheme", parts.scheme, "var(--cat-text)"],
    ["host", parts.host, "var(--cat-security)"],
    ["port", parts.port, "var(--cat-time)"],
    ["path", parts.path, "var(--cat-data)"],
    ["query", parts.query.map(([k, v]) => `${k}=${v}`).join("&") || "(none)", "var(--cat-algo)"],
  ];
  return (
    <div className="flex flex-wrap gap-2">
      {cells.map(([k, v, bg]) => (
        <div key={k} className="brut-sm px-2 py-1" style={{ background: bg }}>
          <div className="label-mono text-[10px] font-bold text-ink/70">{k}</div>
          <div className="font-mono text-sm font-bold text-ink">{v}</div>
        </div>
      ))}
    </div>
  );
}

function MethodTable({ highlight }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full border-collapse text-left text-xs">
        <thead>
          <tr>
            {["method", "safe", "idempotent", "body", "use"].map((h) => (
              <th key={h} className="border-2 border-ink bg-panel-2 px-2 py-1 font-bold text-ink">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {Object.entries(METHODS).map(([m, i]) => (
            <tr key={m} className={m === highlight ? "bg-[var(--cat-security)] font-bold" : ""}>
              <td className="border-2 border-ink px-2 py-1 font-mono">{m}</td>
              <td className="border-2 border-ink px-2 py-1">{i.safe ? "yes" : "no"}</td>
              <td className="border-2 border-ink px-2 py-1">{i.idempotent ? "yes" : "no"}</td>
              <td className="border-2 border-ink px-2 py-1">{i.body ? "yes" : "no"}</td>
              <td className="border-2 border-ink px-2 py-1">{i.use}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/* ---------- lesson ---------- */

function buildLesson(a) {
  const steps = [];
  const phase = []; // which timings are known at each step
  const flowsAt = [];
  const add = (step, known, flows = []) => {
    steps.push(step);
    phase.push(known);
    flowsAt.push(flows);
  };
  const statusKind = a.status < 300 ? "response" : a.status < 400 ? "info" : "danger";
  const LAP = iso(40, 190, 70);
  const DNS_TOP = iso(205, -15, 40);
  const SRV_TOP = iso(345, 125, 60);

  add(
    {
      label: "Enter",
      tag: "problem",
      title: `You send ${a.method} ${a.parts.path}`,
      body: "Before a single byte reaches the server, the browser has to find it, connect to it and secure the line. Let's follow the request hop by hop.",
      keyIdea: "A URL is an address made of parts: scheme, host, port, path and query.",
      changes: [`Host: ${a.parts.host}`, `Port: ${a.parts.port}`, `Path: ${a.parts.path}`],
      stage: <UrlParts parts={a.parts} />,
    },
    []
  );
  const dnsStep = steps.length;
  add(
    {
      label: "DNS",
      tag: "concept",
      title: a.timing.dns ? `DNS: where is ${a.parts.host}?` : "DNS: answer already cached",
      body: a.timing.dns
        ? "Computers route by IP address, not by name. The browser asks a DNS resolver, which answers with an IP like 203.0.113.7."
        : "The browser looked this name up recently, so the IP comes from its cache for free.",
      keyIdea: "DNS answers are cached for a time-to-live (TTL), so repeat visits skip this step.",
      changes: [`DNS: ${a.timing.dns} ms`],
    },
    ["dns"],
    a.timing.dns
      ? [
          { id: "dns-q", at: () => true, props: { from: LAP, to: DNS_TOP, kind: "request", bend: -30, label: a.parts.host } },
          { id: "dns-a", at: () => true, props: { from: iso(190, 20, 10), to: iso(100, 220, 14), kind: "response", bend: -25, label: "203.0.113.7", delay: 0.6 } },
        ]
      : []
  );
  const srvStep = steps.length;
  add(
    {
      label: "Connect",
      tag: "concept",
      title: `TCP handshake with port ${a.parts.port}`,
      body: "SYN, SYN-ACK, ACK: the two machines agree to talk. That costs one round trip (RTT) before anything useful is sent.",
      keyIdea: "Round-trip time is set by distance and the network, not by how fast the server is.",
      changes: [`Connect: ${a.timing.connect} ms (1 RTT)`],
    },
    ["dns", "connect"],
    [
      { id: "syn", at: () => true, props: { from: LAP, to: SRV_TOP, kind: "handshake", bend: 30, label: "SYN" } },
      { id: "synack", at: () => true, props: { from: iso(330, 150, 20), to: iso(100, 230, 14), kind: "handshake", bend: 25, label: "SYN-ACK", delay: 0.6 } },
    ]
  );
  if (a.timing.tls) {
    add(
      {
        label: "TLS",
        tag: "concept",
        title: "TLS: agree on keys, check the certificate",
        body: "https adds encryption. With TLS 1.3 that's one more round trip: the server proves who it is with a certificate, and both sides derive shared keys.",
        changes: [`TLS: ${a.timing.tls} ms (1 RTT)`, "Everything after this is encrypted"],
      },
      ["dns", "connect", "tls"],
      [{ id: "tls", at: () => true, props: { from: LAP, to: SRV_TOP, kind: "secret", bend: 30, label: "TLS 1.3", labelIcon: Lock } }]
    );
  }
  if (a.needsPreflight) {
    add(
      {
        label: "Preflight",
        tag: a.preflight.ok ? "concept" : "watch out",
        title: a.preflight.ok ? "CORS preflight: OPTIONS first, and it's allowed" : "CORS preflight: refused",
        body: `This is a cross-origin request that isn't “simple” (${a.reasons.join("; ")}), so the browser first asks permission with OPTIONS. ${a.preflight.ok ? "The server's answer allows it." : `The server's answer doesn't: ${a.preflight.problems.join("; ")}.`}`,
        keyIdea: "The browser, not the server, enforces CORS. Tools like curl ignore it entirely.",
        changes: [a.preflight.ok ? "Preflight passed" : "The real request is never sent"],
        stage: <Raw text={a.rawPreflight} title="preflight request" />,
      },
      ["dns", "connect", "tls", "preflight"],
      [{ id: "pre", at: () => true, props: { from: LAP, to: SRV_TOP, kind: a.preflight.ok ? "info" : "danger", bend: 30, label: `OPTIONS ${a.parts.path}` } }]
    );
  }
  if (!a.preflight || a.preflight.ok) {
    add(
      {
        label: a.method,
        tag: "try it",
        title: `The request: ${a.method} ${a.parts.path}`,
        body: `${a.info.use} ${a.method} is ${a.info.safe ? "safe (no side effects)" : "not safe (it changes things)"} and ${a.info.idempotent ? "idempotent (repeating it has the same effect)" : "not idempotent (repeating it may do it twice)"}.`,
        changes: [`${a.rawRequest.split("\n").length} lines of plain text`, a.hasBody ? "Has a body" : "No body"],
        stage: <Raw text={a.rawRequest} title="request" />,
      },
      ["dns", "connect", "tls", "preflight", "request"],
      [{ id: "req", at: () => true, props: { from: LAP, to: SRV_TOP, kind: "request", bend: 30, label: `${a.method} ${a.parts.path}`, labelIcon: Send } }]
    );
    add(
      {
        label: String(a.status),
        tag: a.status < 400 ? "try it" : "watch out",
        title: `${a.status} ${a.statusText}: ${statusClass(a.status)}`,
        body: `${a.statusMeaning} The first digit tells you the class: 2xx success, 3xx redirect, 4xx your request was wrong, 5xx the server failed.`,
        changes: [`Status ${a.status}`, `Request + server: ${a.timing.request} ms`],
        stage: <Raw text={a.rawResponse} title="response" />,
      },
      ["dns", "connect", "tls", "preflight", "request"],
      [{ id: "res", at: () => true, props: { from: iso(330, 150, 20), to: iso(100, 230, 14), kind: statusKind, bend: 25, label: `${a.status} ${a.statusText}` } }]
    );
  }
  if (a.cross) {
    add(
      {
        label: "CORS",
        tag: a.allowed ? "concept" : "watch out",
        title: a.allowed ? "CORS check passed: your code gets the response" : "Blocked by CORS",
        body: a.allowed
          ? "The page is on a different origin, but the response carries a matching Access-Control-Allow-Origin header, so the browser hands it to your code."
          : a.blockReason,
        keyIdea: "Same origin = same scheme + host + port. Anything else is cross-origin.",
        changes: [a.allowed ? "Response readable by JavaScript" : "Your fetch() rejects with a TypeError"],
      },
      ["dns", "connect", "tls", "preflight", "request"],
      []
    );
  }
  add(
    {
      label: "Methods",
      tag: "concept",
      title: "Methods and what they promise",
      body: "Safe methods don't change anything. Idempotent ones can be retried safely, which is why browsers and proxies may retry a GET but never a POST.",
      changes: ["GET reads", "POST creates", "PUT replaces", "PATCH edits", "DELETE removes"],
      stage: <MethodTable highlight={a.method} />,
    },
    ["dns", "connect", "tls", "preflight", "request"],
    []
  );
  add(
    {
      label: "Recap",
      tag: "recap",
      title: `Total: ${a.timing.total} ms`,
      body: (
        <ol className="list-decimal space-y-1 pl-5">
          <li>DNS turns the host name into an IP (cached after the first time).</li>
          <li>TCP and TLS each cost a round trip before your request.</li>
          <li>Non-simple cross-origin requests add an OPTIONS preflight.</li>
          <li>The status code's first digit says who's at fault.</li>
          <li>The browser enforces CORS on the response.</li>
        </ol>
      ),
      changes: [`Round trips dominate: RTT × ${[a.timing.connect, a.timing.tls, a.timing.preflight].filter(Boolean).length + 1}`],
    },
    ["dns", "connect", "tls", "preflight", "request"],
    []
  );

  const nodes = [
    { id: "you", from: 0, kind: "laptop", props: { x: 0, y: 160 } },
    { id: "you-pill", from: 0, kind: "pill", props: { x: -104, y: 225, text: "you", Icon: User } },
    { id: "url", from: 0, kind: "pill", props: { x: -70, y: 30, text: a.parts.origin, Icon: Globe } },
    { id: "dns", from: dnsStep, props: (s) => ({ x: 180, y: -40, w: 55, d: 55, h: 40, color: "#54217b", Icon: Database, label: "DNS", sub: a.timing.dns ? "resolver" : "cached", glow: s === dnsStep }) },
    {
      id: "srv",
      from: srvStep,
      props: (s) => ({
        x: 310,
        y: 90,
        w: 70,
        d: 70,
        h: 60,
        color: a.cross && !a.allowed && s >= steps.length - 3 ? "#dc3545" : "#1595d1",
        Icon: Server,
        label: a.parts.host.length > 14 ? `${a.parts.host.slice(0, 13)}…` : a.parts.host,
        sub: `port ${a.parts.port}`,
        glow: s === srvStep,
      }),
    },
  ];
  const flows = flowsAt.flatMap((fs, i) => fs.map((f) => ({ ...f, id: `${f.id}-${i}`, at: [i] })));
  const chips = (i) => {
    const k = phase[i];
    const t = a.timing;
    const v = (name, ms) => (k.includes(name) ? `${ms} ms` : null);
    const total = ["dns", "connect", "tls", "preflight", "request"].filter((n) => k.includes(n)).reduce((s, n) => s + t[n], 0);
    return [
      { Icon: Globe, label: "DNS", value: v("dns", t.dns) },
      { Icon: Handshake, label: "Connect", value: v("connect", t.connect) },
      { Icon: Lock, label: "TLS", value: a.timing.tls ? v("tls", t.tls) : k.includes("tls") ? "none" : null },
      { Icon: ShieldCheck, label: "Preflight", value: a.needsPreflight ? v("preflight", t.preflight) : k.includes("preflight") ? "none" : null },
      { Icon: Timer, label: "Total", value: k.length ? `${total} ms` : null, highlight: true },
    ];
  };

  return {
    lesson: {
      crumb: "Form check / Network / HTTP",
      title: "How a Request Travels",
      subtitle: `Follow ${a.method} ${a.url.href} hop by hop.`,
      minutes: 7,
      level: "Beginner",
      legend: [
        { color: "#1595d1", label: "request" },
        { color: "#198754", label: "response / handshake" },
        { color: "#54217b", label: "TLS" },
        { color: "#dc3545", label: "error / blocked" },
      ],
      learn: [
        { text: "Read the parts of a URL", step: 0 },
        { text: "What DNS, TCP and TLS each cost", step: srvStep },
        { text: "When CORS sends a preflight", step: Math.min(steps.length - 1, srvStep + 2) },
        { text: "What status codes and methods mean", step: steps.length - 2 },
      ],
      world: (i) => <World step={i} nodes={nodes} flows={flows} viewBox="-280 -110 760 400" />,
    },
    steps: steps.map((s, i) => ({ ...s, chips: chips(i) })),
  };
}

/* ---------- lift ---------- */

export default function HttpLift() {
  const lift = getLift("http");
  const [req, setReq] = useState(PRESETS["Simple GET"]);
  const [pageOrigin, setPageOrigin] = useState("https://shop.example");
  const [server, setServer] = useState(DEFAULT_SERVER);
  const [net, setNet] = useState({ rtt: 30, serverMs: 40, dnsCached: false, credentials: false });
  const a = useMemo(() => analyze({ ...req, pageOrigin, server, net }), [req, pageOrigin, server, net]);
  const lesson = useMemo(() => (a.ok ? buildLesson(a) : null), [a]);
  const set = (patch) => setReq((r) => ({ ...r, ...patch }));
  const input = "w-full rounded-md border-2 border-ink bg-white px-3 py-2 font-mono text-sm outline-none focus:ring-4 focus:ring-accent-bright/30";

  return (
    <LiftShell lift={lift} lesson={lesson} formCheckDisabledReason={a.ok ? null : `Fix this first: ${a.error}`} resetKey={JSON.stringify([req, pageOrigin, server, net])}>
      <div className="grid gap-5 lg:grid-cols-2">
        <div className="space-y-5">
          <div className="brut overflow-hidden">
            <div className="border-b-2 border-ink bg-panel-2 px-4 py-2">
              <span className="label-mono font-bold text-ink">Request</span>
            </div>
            <div className="space-y-3 p-4">
              <div className="flex flex-wrap gap-1.5">
                {Object.entries(PRESETS).map(([name, p]) => (
                  <button key={name} onClick={() => setReq(p)} className={`brut-sm brut-press px-2 py-0.5 text-xs font-bold ${p === req ? "bg-ink text-white" : "bg-white text-ink"}`}>
                    {name}
                  </button>
                ))}
              </div>
              <div className="flex gap-2">
                <select value={req.method} onChange={(e) => set({ method: e.target.value })} aria-label="Method" className="rounded-md border-2 border-ink bg-white px-2 font-mono text-sm font-bold">
                  {Object.keys(METHODS).map((m) => (
                    <option key={m}>{m}</option>
                  ))}
                </select>
                <input value={req.urlText} onChange={(e) => set({ urlText: e.target.value })} aria-label="URL" spellCheck={false} className={input} />
              </div>
              <label className="block text-sm font-semibold text-ink">
                Headers (Name: value per line)
                <textarea value={req.headersText} onChange={(e) => set({ headersText: e.target.value })} rows={2} spellCheck={false} className={`mt-1 ${input}`} />
              </label>
              {METHODS[req.method]?.body && (
                <label className="block text-sm font-semibold text-ink">
                  Body
                  <textarea value={req.body} onChange={(e) => set({ body: e.target.value })} rows={2} spellCheck={false} className={`mt-1 ${input}`} />
                </label>
              )}
              <div className="grid grid-cols-2 gap-3">
                <label className="text-sm font-semibold text-ink">
                  Page origin (who's asking)
                  <input value={pageOrigin} onChange={(e) => setPageOrigin(e.target.value)} spellCheck={false} className={`mt-1 ${input}`} />
                </label>
                <label className="text-sm font-semibold text-ink">
                  Server responds with
                  <select value={req.status} onChange={(e) => set({ status: Number(e.target.value) })} className={`mt-1 ${input}`}>
                    {Object.entries(STATUS).map(([c, [t]]) => (
                      <option key={c} value={c}>
                        {c} {t}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
            </div>
          </div>
          <div className="brut overflow-hidden">
            <div className="border-b-2 border-ink bg-panel-2 px-4 py-2">
              <span className="label-mono font-bold text-ink">Server CORS settings and network</span>
            </div>
            <div className="grid gap-3 p-4 sm:grid-cols-2">
              <label className="text-sm font-semibold text-ink sm:col-span-2">
                Access-Control-Allow-Origin
                <input value={server.allowOrigin} onChange={(e) => setServer({ ...server, allowOrigin: e.target.value })} spellCheck={false} className={`mt-1 ${input}`} />
              </label>
              <label className="text-sm font-semibold text-ink">
                Allow-Methods
                <input value={server.allowMethods} onChange={(e) => setServer({ ...server, allowMethods: e.target.value })} spellCheck={false} className={`mt-1 ${input}`} />
              </label>
              <label className="text-sm font-semibold text-ink">
                Allow-Headers
                <input value={server.allowHeaders} onChange={(e) => setServer({ ...server, allowHeaders: e.target.value })} spellCheck={false} className={`mt-1 ${input}`} />
              </label>
              <label className="text-sm font-semibold text-ink">
                Round trip (ms)
                <input type="number" min={1} max={400} value={net.rtt} onChange={(e) => setNet({ ...net, rtt: Math.max(1, Math.min(400, Number(e.target.value) || 1)) })} className={`mt-1 ${input}`} />
              </label>
              <label className="text-sm font-semibold text-ink">
                Server work (ms)
                <input type="number" min={0} max={2000} value={net.serverMs} onChange={(e) => setNet({ ...net, serverMs: Math.max(0, Math.min(2000, Number(e.target.value) || 0)) })} className={`mt-1 ${input}`} />
              </label>
              {[
                ["dnsCached", "DNS already cached", net, setNet],
                ["credentials", "Send cookies (credentials)", net, setNet],
                ["allowCredentials", "Server allows credentials", server, setServer],
              ].map(([k, label, obj, setter]) => (
                <label key={k} className="flex items-center gap-2 text-sm font-semibold text-ink">
                  <input type="checkbox" checked={obj[k]} onChange={(e) => setter({ ...obj, [k]: e.target.checked })} /> {label}
                </label>
              ))}
            </div>
          </div>
        </div>
        <div className="space-y-5">
          <div className="brut overflow-hidden">
            <div className="flex items-center justify-between border-b-2 border-ink bg-panel-2 px-4 py-2">
              <span className="label-mono font-bold text-ink">What happens</span>
              {a.ok && <span className="label-mono font-bold text-ink">{a.timing.total} ms</span>}
            </div>
            <div className="space-y-3 p-4">
              {!a.ok ? (
                <p role="alert" className="brut-sm bg-[#f4a3a3] px-3 py-2 text-sm font-semibold text-ink">
                  {a.error}
                </p>
              ) : (
                <>
                  <UrlParts parts={a.parts} />
                  <div className="flex flex-wrap gap-2 text-sm font-bold">
                    <span className={`brut-sm px-2 py-1 ${a.cross ? "bg-[var(--cat-time)]" : "bg-white"}`}>{a.cross ? "Cross-origin" : "Same origin"}</span>
                    {a.cross && <span className={`brut-sm px-2 py-1 ${a.needsPreflight ? "bg-[var(--cat-text)]" : "bg-white"}`}>{a.needsPreflight ? "Needs preflight" : "Simple request: no preflight"}</span>}
                    <span className={`brut-sm px-2 py-1 ${a.allowed ? "bg-[#7fd3a4]" : "bg-[#f4a3a3]"}`}>{a.allowed ? "Response readable" : "Blocked by CORS"}</span>
                  </div>
                  {a.blockReason && <p className="text-sm text-body">{a.blockReason}</p>}
                  {a.rawPreflight && <Raw text={a.rawPreflight} title="1. preflight" />}
                  <Raw text={a.rawRequest} title={a.rawPreflight ? "2. request" : "request"} />
                  {(!a.preflight || a.preflight.ok) && <Raw text={a.rawResponse} title="response" />}
                </>
              )}
            </div>
          </div>
        </div>
      </div>
    </LiftShell>
  );
}
