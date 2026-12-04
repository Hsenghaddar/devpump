// Pure JWT helpers. Everything runs in the browser (Web Crypto API).

export const SAMPLE_SECRET = "devpump-secret";
export const SAMPLE_TOKEN =
  "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9." +
  "eyJzdWIiOiIxMjM0NTY3ODkwIiwibmFtZSI6IlNhbSBMaWZ0ZXIiLCJhZG1pbiI6ZmFsc2UsImlhdCI6MTc2NDgwMDAwMCwiZXhwIjoxODkzNDU2MDAwfQ." +
  "nc4zQ7mSlKrR1EOngsUILmWvDtMVsUqEbG-JqFXRZ5c"; // exp: 2030-01-01

export function b64urlToBytes(s) {
  if (!/^[A-Za-z0-9_-]*$/.test(s)) throw new Error("contains characters that aren't valid base64url");
  let b = s.replace(/-/g, "+").replace(/_/g, "/");
  while (b.length % 4) b += "=";
  const bin = atob(b);
  return Uint8Array.from(bin, (c) => c.charCodeAt(0));
}

export function bytesToB64url(bytes) {
  let bin = "";
  for (const byte of bytes) bin += String.fromCharCode(byte);
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

export const strToB64url = (str) => bytesToB64url(new TextEncoder().encode(str));

function decodeJsonPart(part, name) {
  let text;
  try {
    text = new TextDecoder("utf-8", { fatal: true }).decode(b64urlToBytes(part));
  } catch (e) {
    throw new Error(`The ${name} isn't valid base64url (${e.message}).`);
  }
  try {
    return { text, json: JSON.parse(text) };
  } catch {
    throw new Error(`The ${name} decodes to text, but it isn't valid JSON.`);
  }
}

/** Parse a JWT into its parts. Returns { ok, error } or { ok, parts, header, payload }. */
export function parseJwt(raw) {
  const token = raw.trim();
  if (!token) return { ok: false, error: "Paste a JWT to get started." };
  const parts = token.split(".");
  if (parts.length !== 3) {
    return {
      ok: false,
      error: `A JWT has 3 parts separated by dots. This one has ${parts.length}.`,
    };
  }
  try {
    const header = decodeJsonPart(parts[0], "header");
    const payload = decodeJsonPart(parts[1], "payload");
    return {
      ok: true,
      token,
      parts: { header: parts[0], payload: parts[1], signature: parts[2] },
      header: header.json,
      headerText: header.text,
      payload: payload.json,
      payloadText: payload.text,
    };
  } catch (e) {
    return { ok: false, error: e.message };
  }
}

const HMAC_ALGS = { HS256: "SHA-256", HS384: "SHA-384", HS512: "SHA-512" };

export const isHmac = (alg) => alg in HMAC_ALGS;

/** HMAC-sign `data` with `secret` using the JWT's alg. Returns base64url. */
export async function hmacSign(alg, secret, data) {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey(
    "raw",
    enc.encode(secret),
    { name: "HMAC", hash: HMAC_ALGS[alg] },
    false,
    ["sign"]
  );
  const sig = await crypto.subtle.sign("HMAC", key, enc.encode(data));
  return bytesToB64url(new Uint8Array(sig));
}

export const CLAIMS = {
  iss: { name: "Issuer", desc: "Who created and signed the token." },
  sub: { name: "Subject", desc: "Who the token is about, usually a user ID." },
  aud: { name: "Audience", desc: "Which app or API the token is meant for." },
  exp: { name: "Expires at", desc: "After this time the token must be rejected.", time: true },
  nbf: { name: "Not before", desc: "The token isn't valid before this time.", time: true },
  iat: { name: "Issued at", desc: "When the token was created.", time: true },
  jti: { name: "JWT ID", desc: "A unique ID, used to stop the same token being replayed." },
};

/** Deterministic date format (same on server and client, avoids hydration mismatches). */
export function fmtTime(sec) {
  if (typeof sec !== "number") return null;
  const d = new Date(sec * 1000);
  if (Number.isNaN(d.getTime())) return null;
  return d.toISOString().replace("T", " ").slice(0, 16) + " UTC";
}

export function shorten(s, n = 14) {
  return s.length > n * 2 + 1 ? `${s.slice(0, n)}…${s.slice(-n)}` : s;
}
