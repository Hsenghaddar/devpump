"use client";

import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { Check, X } from "lucide-react";
import LiftShell from "@/components/LiftShell";
import { getLift } from "@/lib/lifts";
import { CLAIMS, SAMPLE_SECRET, SAMPLE_TOKEN, fmtTime, hmacSign, isHmac, parseJwt } from "./jwt";
import { buildJwtLesson } from "./steps";

// "Now" is only known in the browser; on the server it's null so the expiry badge
// doesn't render with a value that could differ from the client (hydration mismatch).
const PAGE_LOAD_SECONDS = typeof window === "undefined" ? null : Date.now() / 1000;
const noopSubscribe = () => () => {};
const useNow = () => useSyncExternalStore(noopSubscribe, () => PAGE_LOAD_SECONDS, () => null);

function Panel({ title, color, children, right }) {
  return (
    <div className="brut overflow-hidden">
      <div className="flex items-center justify-between border-b-2 border-ink bg-panel-2 px-4 py-2">
        <span className={`text-xs font-semibold uppercase tracking-widest ${color}`}>{title}</span>
        {right}
      </div>
      <div className="p-4">{children}</div>
    </div>
  );
}

export default function JwtLift() {
  const lift = getLift("jwt");
  const [token, setToken] = useState(SAMPLE_TOKEN);
  const [secret, setSecret] = useState(SAMPLE_SECRET);
  // Async HMAC result, tagged with the input it was computed for so a stale result is never shown.
  const [check, setCheck] = useState({ key: null, verdict: null });
  const now = useNow();

  const jwt = useMemo(() => parseJwt(token), [token]);
  const alg = jwt.ok ? jwt.header?.alg : null;
  const checkKey = `${token}\u0000${secret}`;
  const verdict = check.key === checkKey ? check.verdict : null; // 'valid' | 'invalid' | null

  useEffect(() => {
    let cancel = false;
    if (!jwt.ok || !isHmac(alg) || !secret) return;
    hmacSign(alg, secret, `${jwt.parts.header}.${jwt.parts.payload}`).then((sig) => {
      if (!cancel) setCheck({ key: checkKey, verdict: sig === jwt.parts.signature ? "valid" : "invalid" });
    });
    return () => {
      cancel = true;
    };
  }, [jwt, alg, secret, checkKey]);

  const lesson = useMemo(() => (jwt.ok ? buildJwtLesson(jwt, secret, verdict, now) : null), [jwt, secret, verdict, now]);

  const exp = jwt.ok ? jwt.payload?.exp : undefined;
  const expired = now !== null && typeof exp === "number" && exp < now;

  return (
    <LiftShell lift={lift} lesson={lesson} formCheckDisabledReason={jwt.ok ? null : `Fix the token first: ${jwt.error}`}>
      <div className="grid gap-4 lg:grid-cols-2">
        {/* Input side */}
        <div className="space-y-4">
          <Panel
            title="Your token"
            color="text-text"
            right={
              <div className="flex gap-3 text-xs text-muted">
                <button
                  className="hover:text-text"
                  onClick={() => {
                    setToken(SAMPLE_TOKEN);
                    setSecret(SAMPLE_SECRET);
                  }}
                >
                  sample
                </button>
                <button className="hover:text-text" onClick={() => setToken("")}>
                  clear
                </button>
              </div>
            }
          >
            <textarea
              value={token}
              onChange={(e) => setToken(e.target.value)}
              spellCheck={false}
              rows={6}
              placeholder="eyJhbGciOi…"
              className="w-full resize-y rounded-md border-2 border-ink bg-white p-3 font-mono text-sm text-ink outline-none focus:ring-4 focus:ring-accent-bright/30"
            />
            {jwt.ok ? (
              <div className="mt-3 break-all font-mono text-xs leading-relaxed">
                <span className="text-jwt-h">{jwt.parts.header}</span>
                <span className="text-muted">.</span>
                <span className="text-jwt-p">{jwt.parts.payload}</span>
                <span className="text-muted">.</span>
                <span className="text-jwt-s">{jwt.parts.signature}</span>
              </div>
            ) : (
              <div className="mt-3 rounded-lg bg-bad/10 px-3 py-2 text-sm text-bad">{jwt.error}</div>
            )}
          </Panel>

          <Panel title="Verify signature" color="text-jwt-s">
            <label className="text-xs text-muted" htmlFor="secret">
              Secret (HS256/384/512). Never paste a production secret anywhere you don't trust.
            </label>
            <input
              id="secret"
              value={secret}
              onChange={(e) => setSecret(e.target.value)}
              spellCheck={false}
              placeholder="your-256-bit-secret"
              className="mt-2 w-full rounded-md border-2 border-ink bg-white px-3 py-2 font-mono text-sm text-ink outline-none focus:ring-4 focus:ring-accent-bright/30"
            />
            <div className="mt-3 text-sm">
              {!jwt.ok ? (
                <span className="text-muted">Waiting for a valid token…</span>
              ) : !isHmac(alg) ? (
                <span className="text-warn">
                  {String(alg)} uses a public/private key pair. Verifying that isn't supported in this lift yet.
                </span>
              ) : !secret ? (
                <span className="text-muted">Enter the secret to verify.</span>
              ) : verdict === "valid" ? (
                <span className="inline-flex items-center gap-1.5 font-medium text-good"><Check size={15} /> Signature verified</span>
              ) : verdict === "invalid" ? (
                <span className="inline-flex items-center gap-1.5 font-medium text-bad"><X size={15} /> Invalid signature</span>
              ) : (
                <span className="text-muted">Checking…</span>
              )}
            </div>
          </Panel>
        </div>

        {/* Decoded side */}
        <div className="space-y-4">
          <Panel title="Header" color="text-jwt-h">
            <pre className="thin-scroll overflow-x-auto font-mono text-sm text-jwt-h">
              {jwt.ok ? JSON.stringify(jwt.header, null, 2) : "—"}
            </pre>
          </Panel>
          <Panel
            title="Payload"
            color="text-jwt-p"
            right={
              jwt.ok &&
              typeof exp === "number" &&
              now !== null && (
                <span
                  className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${
                    expired ? "bg-bad/15 text-bad" : "bg-good/15 text-good"
                  }`}
                >
                  {expired ? "expired" : "not expired"}
                </span>
              )
            }
          >
            <pre className="thin-scroll overflow-x-auto font-mono text-sm text-jwt-p">
              {jwt.ok ? JSON.stringify(jwt.payload, null, 2) : "—"}
            </pre>
            {jwt.ok && (
              <div className="mt-3 space-y-1 border-t border-line pt-3 text-xs text-muted">
                {Object.entries(jwt.payload ?? {})
                  .filter(([k]) => CLAIMS[k]?.time && fmtTime(jwt.payload[k]))
                  .map(([k, v]) => (
                    <div key={k}>
                      <span className="font-mono text-jwt-p">{k}</span> {CLAIMS[k].name.toLowerCase()}:{" "}
                      <span className="text-text">{fmtTime(v)}</span>
                    </div>
                  ))}
              </div>
            )}
          </Panel>
        </div>
      </div>
    </LiftShell>
  );
}
