"use client";

import { motion } from "framer-motion";
import { useEffect, useState } from "react";
import { Braces, Check, Clock, Cog, Eye, FileText, KeyRound, LockOpen, Server, ShieldCheck, User, X } from "lucide-react";
import { World, iso } from "@/components/iso";
import { CLAIMS, fmtTime, hmacSign, isHmac, shorten, strToB64url } from "./jwt";

const PART_STYLE = {
  header: "text-jwt-h",
  payload: "text-jwt-p",
  signature: "text-jwt-s",
};

function Mono({ children, className = "" }) {
  return (
    <div className={`thin-scroll overflow-x-auto rounded-xl border border-line bg-bg p-4 font-mono text-sm ${className}`}>
      {children}
    </div>
  );
}

function Arrow() {
  return <div className="my-2 text-center text-muted">↓</div>;
}

/* ---------- Step visuals ---------- */

function SplitVisual({ jwt }) {
  const names = ["header", "payload", "signature"];
  return (
    <div>
      <Mono className="break-all whitespace-normal">
        {names.map((n, idx) => (
          <span key={n}>
            <motion.span
              className={PART_STYLE[n]}
              initial={{ opacity: 0.25 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 0.3 + idx * 0.5 }}
            >
              {jwt.parts[n]}
            </motion.span>
            {idx < 2 && (
              <motion.span
                className="mx-0.5 rounded bg-accent px-1 font-bold text-accent-ink"
                initial={{ scale: 0.4, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                transition={{ delay: 1.8 + idx * 0.25, type: "spring" }}
              >
                .
              </motion.span>
            )}
          </span>
        ))}
      </Mono>
      <div className="mt-4 grid gap-3 sm:grid-cols-3">
        {names.map((n, idx) => (
          <motion.div
            key={n}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 2.3 + idx * 0.2 }}
            className="rounded-xl border border-line p-3"
          >
            <div className={`text-sm font-semibold capitalize ${PART_STYLE[n]}`}>{n}</div>
            <div className="mt-1 font-mono text-xs text-muted">{jwt.parts[n].length} chars</div>
          </motion.div>
        ))}
      </div>
    </div>
  );
}

function DecodeVisual({ encoded, text, json, part }) {
  return (
    <div>
      <div className="mb-1 text-xs text-muted">base64url (what's in your token)</div>
      <Mono className={`break-all whitespace-normal ${PART_STYLE[part]}`}>{encoded}</Mono>
      <Arrow />
      <div className="mb-1 text-xs text-muted">decoded bytes as UTF-8 text</div>
      <Mono className="break-all whitespace-normal">{text}</Mono>
      <Arrow />
      <div className="mb-1 text-xs text-muted">parsed JSON</div>
      <Mono>
        <pre className={PART_STYLE[part]}>{JSON.stringify(json, null, 2)}</pre>
      </Mono>
    </div>
  );
}

function ClaimsVisual({ payload }) {
  const entries = Object.entries(payload ?? {});
  if (!entries.length) return <Mono>This payload has no claims.</Mono>;
  return (
    <div className="overflow-hidden rounded-xl border border-line">
      <table className="w-full text-sm">
        <tbody>
          {entries.map(([k, v], idx) => {
            const known = CLAIMS[k];
            const t = known?.time ? fmtTime(v) : null;
            return (
              <motion.tr
                key={k}
                initial={{ opacity: 0, x: -8 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: idx * 0.12 }}
                className="border-b border-line last:border-0"
              >
                <td className="w-28 bg-panel-2 px-3 py-2 align-top font-mono text-jwt-p">{k}</td>
                <td className="px-3 py-2 align-top">
                  <div className="break-all font-mono">{JSON.stringify(v)}</div>
                  {t && <div className="text-xs text-accent">= {t}</div>}
                </td>
                <td className="hidden px-3 py-2 align-top text-xs text-muted sm:table-cell">
                  {known ? (
                    <>
                      <span className="text-text">{known.name}</span>: {known.desc}
                    </>
                  ) : (
                    "Custom claim added by the app that issued this token."
                  )}
                </td>
              </motion.tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

function ReadableVisual({ jwt }) {
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <div className="rounded-xl border border-line p-4">
        <LockOpen size={26} className="text-accent" />
        <div className="mt-2 font-semibold">What we needed to read it</div>
        <ul className="mt-2 space-y-1 text-sm text-muted">
          <li className="flex gap-2"><Check size={15} className="mt-0.5 text-good" /> the token</li>
          <li className="flex gap-2"><Check size={15} className="mt-0.5 text-good" /> base64url decoding (built into every language)</li>
          <li className="flex gap-2 text-bad"><X size={15} className="mt-0.5" /> no key, no password, no secret</li>
        </ul>
      </div>
      <div className="rounded-xl border border-line p-4">
        <Eye size={26} className="text-bad" />
        <div className="mt-2 font-semibold">So anyone who sees this token can read</div>
        <div className="mt-2 flex flex-wrap gap-1.5">
          {Object.keys(jwt.payload ?? {}).map((k) => (
            <span key={k} className="rounded border border-line px-2 py-0.5 font-mono text-xs text-jwt-p">
              {k}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}

function SignatureVisual({ jwt, secret }) {
  const alg = jwt.header?.alg;
  const [computed, setComputed] = useState({ key: null, sig: null });
  const signingInput = `${jwt.parts.header}.${jwt.parts.payload}`;
  const key = `${signingInput}\u0000${secret}`;
  const expected = computed.key === key ? computed.sig : null;

  useEffect(() => {
    let cancel = false;
    if (isHmac(alg) && secret) {
      hmacSign(alg, secret, signingInput).then((sig) => !cancel && setComputed({ key, sig }));
    }
    return () => {
      cancel = true;
    };
  }, [alg, secret, signingInput, key]);

  if (!isHmac(alg)) {
    return (
      <Mono className="text-sm leading-relaxed">
        <div className="text-muted">{`// alg = ${String(alg)}`}</div>
        <div>
          signature = sign(<span className="text-jwt-h">header</span>.<span className="text-jwt-p">payload</span>,{" "}
          <span className="text-warn">private key</span>)
        </div>
        <div className="mt-2 text-muted">
          {"// verify with the issuer's "}
          <span className="text-good">public key</span>. Asymmetric verification isn't in
          this lift yet.
        </div>
      </Mono>
    );
  }

  const hash = alg.replace("HS", "SHA-");
  const shown = secret ? expected : null;
  const match = shown && shown === jwt.parts.signature;
  return (
    <div className="space-y-3">
      <Mono className="text-sm leading-relaxed">
        <div className="text-muted">{`// ${alg} = HMAC using ${hash}`}</div>
        <div>
          HMAC-{hash}(
          <div className="pl-5">
            <span className="text-jwt-h">{shorten(jwt.parts.header, 10)}</span>.
            <span className="text-jwt-p">{shorten(jwt.parts.payload, 10)}</span>,
          </div>
          <div className="pl-5">
            <span className="text-warn">{secret ? `"${secret}"` : "<your secret>"}</span>
          </div>
          )
        </div>
      </Mono>
      <Arrow />
      {secret ? (
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="rounded-xl border border-line p-3">
            <div className="text-xs text-muted">We computed</div>
            <div className="mt-1 break-all font-mono text-sm text-jwt-s">{shown ?? "…"}</div>
          </div>
          <div className="rounded-xl border border-line p-3">
            <div className="text-xs text-muted">Signature in your token</div>
            <div className="mt-1 break-all font-mono text-sm text-jwt-s">{jwt.parts.signature}</div>
          </div>
          {shown && (
            <motion.div
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              className={`rounded-xl p-3 text-center font-semibold sm:col-span-2 ${
                match ? "bg-good/15 text-good" : "bg-bad/15 text-bad"
              }`}
            >
              {match ? "They match. The token is genuine and untouched." : "No match. Wrong secret, or the token was changed."}
            </motion.div>
          )}
        </div>
      ) : (
        <Mono className="text-sm text-muted">
          Enter the secret in the tool above and we'll recompute the signature live.
        </Mono>
      )}
    </div>
  );
}

function TamperLab({ jwt, secret }) {
  const pretty = JSON.stringify(jwt.payload, null, 2);
  const [text, setText] = useState(pretty);
  const [computed, setComputed] = useState({ key: null, sig: null });

  let edited = null;
  let parseError = null;
  try {
    edited = JSON.parse(text);
  } catch {
    parseError = "That isn't valid JSON yet.";
  }
  const unchanged = edited && JSON.stringify(edited) === JSON.stringify(jwt.payload);
  const newPayloadPart = edited ? (unchanged ? jwt.parts.payload : strToB64url(JSON.stringify(edited))) : null;
  const alg = jwt.header?.alg;
  const canCheck = isHmac(alg) && !!secret && newPayloadPart;
  const input = `${jwt.parts.header}.${newPayloadPart}`;
  const key = `${input}\u0000${secret}`;
  const expected = computed.key === key ? computed.sig : null; // never show a stale result

  useEffect(() => {
    let cancel = false;
    if (canCheck) {
      hmacSign(alg, secret, input).then((sig) => !cancel && setComputed({ key, sig }));
    }
    return () => {
      cancel = true;
    };
  }, [canCheck, alg, secret, input, key]);

  const valid = canCheck && expected === jwt.parts.signature;

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <div>
        <div className="mb-1 flex items-center justify-between text-xs text-muted">
          <span>Edit the payload (you're the attacker)</span>
          <button onClick={() => setText(pretty)} className="hover:text-text">
            reset
          </button>
        </div>
        <textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          spellCheck={false}
          rows={9}
          className="w-full rounded-xl border border-line bg-bg p-3 font-mono text-sm text-jwt-p outline-none focus:border-jwt-p"
        />
        <div className="mt-1 text-xs text-muted">
          Try it: change <code className="text-text">&quot;admin&quot;: false</code> to{" "}
          <code className="text-text">true</code>, or change the name.
        </div>
      </div>
      <div className="space-y-3">
        <div>
          <div className="mb-1 text-xs text-muted">Forged token = original header + your payload + original signature</div>
          <Mono className="break-all whitespace-normal text-xs">
            <span className="text-jwt-h">{shorten(jwt.parts.header, 8)}</span>.
            <span className={unchanged ? "text-jwt-p" : "bg-warn/20 text-warn"}>
              {newPayloadPart ? shorten(newPayloadPart, 12) : "…"}
            </span>
            .<span className="text-jwt-s">{shorten(jwt.parts.signature, 8)}</span>
          </Mono>
        </div>
        {parseError ? (
          <div className="rounded-xl bg-warn/10 p-3 text-sm text-warn">{parseError}</div>
        ) : !isHmac(alg) ? (
          <div className="rounded-xl border border-line p-3 text-sm text-muted">
            This token uses {String(alg)}. The idea is the same: the server re-checks the signature against the payload
            and the edit breaks it.
          </div>
        ) : !secret ? (
          <div className="rounded-xl border border-line p-3 text-sm text-muted">
            Add the secret in the tool above to run the real server check.
          </div>
        ) : (
          <>
            <div className="rounded-xl border border-line p-3 text-sm">
              <div className="text-xs text-muted">Server recomputes the signature for this payload</div>
              <div className="mt-1 break-all font-mono text-xs text-jwt-s">{expected ?? "…"}</div>
            </div>
            <motion.div
              key={String(valid)}
              hidden={expected === null}
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              className={`rounded-xl p-4 text-center font-semibold ${valid ? "bg-good/15 text-good" : "bg-bad/15 text-bad"}`}
            >
              {valid
                ? "Accepted: payload unchanged, signature matches."
                : "Rejected: signature doesn't match. Nice try, attacker."}
            </motion.div>
          </>
        )}
      </div>
    </div>
  );
}

function RecapVisual() {
  const items = [
    ["Signed ≠ encrypted", "Anyone can read a JWT. Never put passwords or secrets in the payload."],
    ["The signature is the lock", "Change one character of the header or payload and the signature no longer matches."],
    ["Keep the secret secret", "Anyone with the HMAC secret can forge valid tokens."],
    ["Always check exp", "A valid signature on an expired token is still a rejected token."],
  ];
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      {items.map(([t, d], idx) => (
        <motion.div
          key={t}
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: idx * 0.1 }}
          className="rounded-xl border border-line p-4"
        >
          <div className="font-semibold">
            <Check size={15} className="mr-1.5 inline -translate-y-px text-good" />
            {t}
          </div>
          <div className="mt-1 text-sm text-muted">{d}</div>
        </motion.div>
      ))}
    </div>
  );
}

/* ---------- The lesson world: one scene that grows step by step ---------- */

const BOX = { blue: "#1595d1", purple: "#54217b", pink: "#c2255c", teal: "#0f9d9a", red: "#dc3545", green: "#198754" };
const PART_ON = { header: 2, payload: 3, signature: 6 };

function JwtWorld({ step, alg, claimCount, expLabel, verdict }) {
  const T = { TAMPER: 7, RECAP: 8 };
  const slab = (id, y, color, Icon, sub) => ({
    id,
    from: 1,
    props: (s) => ({
      x: 60,
      y,
      w: 60,
      d: 50,
      h: 18,
      color: id === "payload" && s === T.TAMPER ? BOX.red : color,
      Icon,
      label: id,
      sub: sub(s),
      glow: s === PART_ON[id] || (id === "payload" && s === T.TAMPER) ? true : s === 1 ? undefined : false,
    }),
  });
  const nodes = [
    { id: "you", from: 0, kind: "laptop", props: { x: 0, y: 160 } },
    { id: "you-pill", from: 0, kind: "pill", props: { x: -104, y: 222, text: "you", Icon: User } },
    {
      id: "api",
      from: 0,
      props: (s) => ({
        x: 260,
        y: 20,
        w: 70,
        d: 70,
        h: 60,
        color: s === T.TAMPER ? BOX.red : BOX.blue,
        Icon: Server,
        label: "API",
        sub: s === T.TAMPER ? "rejected" : "server",
        glow: s === 0 || s === T.TAMPER ? true : false,
      }),
    },
    {
      id: "secret",
      from: 0,
      props: (s) => ({ x: 335, y: -75, w: 50, d: 50, h: 30, color: BOX.purple, Icon: KeyRound, label: "secret", sub: "server only", glow: s === 6 }),
    },
    slab("header", -10, BOX.pink, Braces, (s) => (s >= 2 ? String(alg) : null)),
    slab("payload", -80, BOX.purple, FileText, (s) => (s === T.TAMPER ? "edited" : s >= 4 ? expLabel : s >= 3 ? `${claimCount} claims` : null)),
    slab("signature", -150, BOX.teal, ShieldCheck, (s) => (s >= 6 ? (verdict === "valid" ? "verified" : verdict === "invalid" ? "mismatch" : "HMAC") : null)),
    {
      id: "anyone",
      from: 5,
      props: (s) => ({ x: -150, y: -90, w: 55, d: 55, h: 34, color: BOX.red, Icon: Eye, label: "anyone", sub: "proxy · logs · XSS", glow: s === 5 }),
    },
    {
      id: "hmac",
      from: 6,
      props: (s) => ({ x: 250, y: -200, w: 65, d: 65, h: 50, color: BOX.blue, Icon: Cog, label: "HMAC", sub: "SHA-256", glow: s === 6 }),
    },
  ];
  const flows = [
    { id: "login", at: [0], props: { from: iso(20, 150, 70), to: iso(280, 40, 50), kind: "request", bend: -60, label: "POST /login" } },
    { id: "token", at: [0], props: { from: iso(275, 80, 10), to: iso(100, 230, 14), kind: "response", bend: -30, label: "200 · eyJhbGci…", labelAt: 0.6, delay: 0.6 } },
    { id: "secret-api", at: [0], props: { from: iso(345, -30, 20), to: iso(325, 30, 40), kind: "secret", bend: 10, dot: false } },
    { id: "split", at: [1], props: { from: iso(40, 160, 70), to: iso(90, 15, 18), kind: "info", bend: -20, label: "split on the dots" } },
    { id: "b64-h", at: [2], props: { from: iso(90, 15, 18), to: iso(10, 150, 72), kind: "info", bend: 25, label: "base64url decode" } },
    { id: "b64-p", at: [3, 4], props: { from: iso(90, -55, 18), to: iso(10, 150, 72), kind: "info", bend: 30, label: "base64url decode" } },
    { id: "leak", at: [5], props: { from: iso(60, -55, 12), to: iso(-95, -62, 20), kind: "danger", bend: -15, label: "decodes it · no key", labelAt: 0.55 } },
    { id: "h-hmac", at: [6], props: { from: iso(120, 15, 10), to: iso(250, -170, 25), kind: "request", bend: -30 } },
    { id: "p-hmac", at: [6], props: { from: iso(120, -55, 10), to: iso(255, -160, 20), kind: "request", bend: -10, label: "header.payload", labelAt: 0.4 } },
    { id: "s-hmac", at: [6], props: { from: iso(360, -75, 30), to: iso(300, -135, 30), kind: "secret", bend: 15, label: "secret" } },
    { id: "hmac-sig", at: [6], props: { from: iso(250, -150, 15), to: iso(120, -125, 18), kind: "response", bend: -20, delay: 0.6 } },
    { id: "forged", at: [7], props: { from: iso(20, 150, 70), to: iso(280, 40, 50), kind: "danger", bend: 50, label: "forged token" } },
  ];
  return <World step={step} nodes={nodes} flows={flows} viewBox="-275 -180 740 420" />;
}

/* ---------- Lesson builder ---------- */

export function buildJwtLesson(jwt, secret, verdict, now) {
  const alg = jwt.header?.alg;
  const claimCount = Object.keys(jwt.payload ?? {}).length;
  const exp = jwt.payload?.exp;
  const expired = now != null && typeof exp === "number" && exp < now; // now is null during prerender
  const expLabel = typeof exp === "number" ? (expired ? "expired" : `exp ${fmtTime(exp).slice(0, 10)}`) : "no exp";

  const chipsAt = (n) => [
    { Icon: Braces, label: "Header", value: n >= 2 ? String(alg) : null },
    { Icon: FileText, label: "Payload", value: n >= 3 ? `${claimCount} claims` : null },
    {
      Icon: Clock,
      label: "Expires",
      value: n >= 4 ? (typeof exp === "number" ? (expired ? "expired" : fmtTime(exp).slice(0, 10)) : "never") : null,
      tone: n >= 4 && expired ? "bad" : undefined,
    },
    {
      Icon: KeyRound,
      label: "Signature",
      value: n >= 6 ? (verdict === "valid" ? "valid" : verdict === "invalid" ? "invalid" : "needs secret") : null,
      tone: n >= 6 ? (verdict === "valid" ? "good" : verdict === "invalid" ? "bad" : undefined) : undefined,
      highlight: n >= 6,
    },
  ];

  const steps = [
    {
      label: "Log in",
      tag: "problem",
      title: "You log in. The server hands you a token.",
      body: (
        <>
          <p>
            After you log in, the API sends back a JWT. Your browser attaches it to every request after that, so the
            server knows who you are without asking for your password again.
          </p>
          <p>But what's actually inside that blob of text, and why can't you just edit it to become an admin?</p>
        </>
      ),
      changes: ["You: a browser on a laptop", "API server that knows a secret", "The server sends back a token"],
      keyIdea: "A JWT is a signed note from the server: “this person is who they say they are, until this time.”",
    },
    {
      label: "3 parts",
      tag: "concept",
      title: "It's just 3 parts",
      body: "A JWT looks like random noise, but it's three chunks of text glued together with dots.",
      stage: <SplitVisual jwt={jwt} />,
      changes: ["Token split on its two dots", "header · payload · signature"],
      keyIdea: "header.payload.signature: always in that order, always two dots.",
    },
    {
      label: "Header",
      tag: "concept",
      title: "Decode the header",
      body: (
        <>
          The first part is base64url-encoded JSON. Decoding it shows the algorithm used to sign the token:{" "}
          <code className="text-jwt-h">{String(alg)}</code>.
        </>
      ),
      stage: <DecodeVisual encoded={jwt.parts.header} text={jwt.headerText} json={jwt.header} part="header" />,
      changes: [`Header decoded: alg ${String(alg)}`],
      keyIdea: "base64url is an encoding, not encryption. It just makes bytes safe to put in a URL.",
    },
    {
      label: "Payload",
      tag: "concept",
      title: "Decode the payload",
      body: "Same trick for the middle part. This is the data the token carries, called claims.",
      stage: <DecodeVisual encoded={jwt.parts.payload} text={jwt.payloadText} json={jwt.payload} part="payload" />,
      changes: [`Payload decoded: ${claimCount} claims`],
    },
    {
      label: "Claims",
      tag: "concept",
      title: "Read the claims",
      body: "Some claim names are standard and every server understands them. The rest are custom to the app.",
      stage: <ClaimsVisual payload={jwt.payload} />,
      changes: [typeof exp === "number" ? `Expiry read: ${expLabel}` : "No exp claim: this token never expires"],
      keyIdea: "Times like exp and iat are Unix seconds: seconds since 1 Jan 1970 UTC.",
    },
    {
      label: "Readable",
      tag: "watch out",
      title: "Anyone can read this",
      body: "We just read the whole token without any key. So can a proxy, a log file, a browser extension, or an attacker running script on your page.",
      stage: <ReadableVisual jwt={jwt} />,
      changes: ["Anyone who sees the token", "They decode it with no key at all"],
      keyIdea: "A JWT is signed, not encrypted. Treat the payload as public.",
    },
    {
      label: "Signature",
      tag: "concept",
      title: "The signature",
      body: isHmac(alg)
        ? "The server feeds header.payload and a secret only it knows into HMAC. Same input + same secret = same signature, every time."
        : "This token is signed with a private key; the server verifies it with the matching public key.",
      stage: <SignatureVisual jwt={jwt} secret={secret} />,
      changes: ["HMAC machine", "Secret goes in, signature comes out", `Your signature: ${verdict === "valid" ? "matches" : verdict === "invalid" ? "doesn't match this secret" : "needs the secret to check"}`],
      keyIdea: "The signature proves the header and payload haven't changed since the server signed them.",
    },
    {
      label: "Tamper",
      tag: "try it",
      title: "Tamper test",
      body: "Your turn to be the attacker. Edit the payload on the stage and watch what the server sees.",
      stage: <TamperLab jwt={jwt} secret={secret} />,
      changes: ["Payload edited by an attacker", "Old signature no longer fits", "API rejects the forged token"],
      keyIdea: "You can change the payload, but without the secret you can't make a matching signature.",
    },
    {
      label: "Recap",
      tag: "recap",
      title: "Rep complete",
      body: "You just did a full JWT rep. Here's what to remember.",
      stage: <RecapVisual />,
      changes: ["Full picture: login, decode, sign, verify"],
    },
  ].map((s, n) => ({ ...s, chips: chipsAt(n) }));

  return {
    lesson: {
      crumb: "Form check / Security / JWT",
      title: "How a JWT Proves Who You Are",
      subtitle: "Follow your own token from login to signature check, then try to forge it.",
      minutes: 6,
      level: "Beginner",
      world: (i) => <JwtWorld step={i} alg={alg} claimCount={claimCount} expLabel={expLabel} verdict={verdict} />,
      legend: [
        { color: "#1595d1", label: "request" },
        { color: "#198754", label: "response" },
        { color: "#54217b", label: "secret" },
      ],
      learn: [
        { text: "What the 3 parts of a JWT are", step: 1 },
        { text: "How to decode a token by hand", step: 3 },
        { text: "What claims like exp and sub mean", step: 4 },
        { text: "Why a JWT is signed, not encrypted", step: 5 },
        { text: "Why a tampered token gets rejected", step: 7 },
      ],
    },
    steps,
  };
}
