// HTTP request model: URL anatomy, method semantics, CORS decisions and timing.
// Nothing is sent over the network; this models what the browser and server would do.

export const METHODS = {
  GET: { safe: true, idempotent: true, body: false, cacheable: true, use: "Read a resource." },
  HEAD: { safe: true, idempotent: true, body: false, cacheable: true, use: "Like GET, but headers only." },
  POST: { safe: false, idempotent: false, body: true, cacheable: false, use: "Create something or trigger an action." },
  PUT: { safe: false, idempotent: true, body: true, cacheable: false, use: "Replace a resource completely." },
  PATCH: { safe: false, idempotent: false, body: true, cacheable: false, use: "Change part of a resource." },
  DELETE: { safe: false, idempotent: true, body: false, cacheable: false, use: "Remove a resource." },
  OPTIONS: { safe: true, idempotent: true, body: false, cacheable: false, use: "Ask what's allowed (used by CORS preflight)." },
};

export const STATUS = {
  200: ["OK", "Success. The body has what you asked for."],
  201: ["Created", "Success, and a new resource was made (usually after POST)."],
  204: ["No Content", "Success, nothing to send back (common for DELETE)."],
  301: ["Moved Permanently", "Use the URL in the Location header from now on."],
  304: ["Not Modified", "Your cached copy is still good; no body sent."],
  400: ["Bad Request", "The request itself is malformed or invalid."],
  401: ["Unauthorized", "You're not logged in (no or bad credentials)."],
  403: ["Forbidden", "You're logged in, but not allowed to do this."],
  404: ["Not Found", "Nothing lives at this path."],
  409: ["Conflict", "The request clashes with the current state (e.g. duplicate)."],
  429: ["Too Many Requests", "Slow down: you hit a rate limit."],
  500: ["Internal Server Error", "The server crashed or hit a bug."],
  503: ["Service Unavailable", "The server is overloaded or down for maintenance."],
};
export const statusClass = (code) =>
  ({ 1: "Informational", 2: "Success", 3: "Redirection", 4: "Client error (your request)", 5: "Server error (their side)" })[String(code)[0]];

const SAFE_HEADERS = ["accept", "accept-language", "content-language", "content-type", "range"];
const SAFE_CT = ["application/x-www-form-urlencoded", "multipart/form-data", "text/plain"];

export function parseHeaders(text) {
  const out = [];
  for (const [i, raw] of text.split("\n").entries()) {
    const line = raw.trim();
    if (!line) continue;
    const m = line.match(/^([A-Za-z0-9-]+)\s*:\s*(.*)$/);
    if (!m) return { ok: false, error: `Header line ${i + 1} should look like Name: value.` };
    out.push({ name: m[1], value: m[2] });
  }
  return { ok: true, headers: out };
}

const originOf = (u) => `${u.protocol}//${u.hostname}${u.port ? `:${u.port}` : ""}`;

/**
 * Model one request. Returns { ok:false, error } or a full analysis:
 * { url, parts, method, info, cross, simple, reasons, preflight, allowed, blockReason, timing, rawRequest, rawResponse }.
 */
export function analyze({ method, urlText, pageOrigin, headersText, body, server, net, status }) {
  let url;
  try {
    url = new URL(urlText);
  } catch {
    return { ok: false, error: "That isn't a full URL. Include the scheme, like https://api.example.com/users?id=7." };
  }
  if (!["http:", "https:"].includes(url.protocol)) return { ok: false, error: "Use an http:// or https:// URL." };
  let page;
  try {
    page = new URL(pageOrigin);
  } catch {
    return { ok: false, error: "The page origin should look like https://app.example.com." };
  }
  const hp = parseHeaders(headersText);
  if (!hp.ok) return hp;
  const headers = hp.headers;
  const info = METHODS[method];
  if (!info) return { ok: false, error: "Pick a method." };

  const https = url.protocol === "https:";
  const port = url.port || (https ? "443" : "80");
  const parts = {
    scheme: url.protocol.replace(":", ""),
    host: url.hostname,
    port,
    path: url.pathname,
    query: [...url.searchParams.entries()],
    origin: originOf(url),
  };
  const cross = originOf(url) !== originOf(page);

  // Is it a CORS "simple" request?
  const reasons = [];
  if (!["GET", "HEAD", "POST"].includes(method)) reasons.push(`${method} isn't GET, HEAD or POST`);
  for (const h of headers) {
    const n = h.name.toLowerCase();
    if (!SAFE_HEADERS.includes(n)) reasons.push(`header ${h.name} isn't on the safelist`);
    if (n === "content-type" && !SAFE_CT.includes(h.value.split(";")[0].trim().toLowerCase())) reasons.push(`Content-Type ${h.value} isn't form or plain text`);
  }
  const simple = reasons.length === 0;
  const needsPreflight = cross && !simple;

  const originAllowed = server.allowOrigin.trim() === "*" || server.allowOrigin.split(",").map((s) => s.trim()).includes(originOf(page));
  const allowedMethods = server.allowMethods.split(",").map((s) => s.trim().toUpperCase()).filter(Boolean);
  const allowedHeaders = server.allowHeaders.split(",").map((s) => s.trim().toLowerCase()).filter(Boolean);
  const credWildcard = net.credentials && server.allowOrigin.trim() === "*";

  let preflight = null;
  if (needsPreflight) {
    const nonSafe = headers.map((h) => h.name.toLowerCase()).filter((n) => !SAFE_HEADERS.includes(n) || n === "content-type");
    const problems = [];
    if (!originAllowed) problems.push(`the server doesn't list ${originOf(page)} in Access-Control-Allow-Origin`);
    if (!["GET", "HEAD", "POST"].includes(method) && !allowedMethods.includes(method)) problems.push(`${method} isn't in Access-Control-Allow-Methods`);
    const missing = nonSafe.filter((n) => !allowedHeaders.includes(n) && !(n === "content-type" && SAFE_CT.includes((headers.find((h) => h.name.toLowerCase() === n)?.value ?? "").toLowerCase())));
    if (missing.length) problems.push(`header${missing.length > 1 ? "s" : ""} ${missing.join(", ")} not in Access-Control-Allow-Headers`);
    if (credWildcard) problems.push("credentials can't be used with Access-Control-Allow-Origin: *");
    if (net.credentials && !server.allowCredentials) problems.push("the server doesn't send Access-Control-Allow-Credentials: true");
    preflight = { ok: problems.length === 0, problems, requestHeaders: nonSafe };
  }

  let allowed = true;
  let blockReason = null;
  if (cross) {
    if (preflight && !preflight.ok) {
      allowed = false;
      blockReason = `Preflight failed: ${preflight.problems.join("; ")}. The real request is never sent.`;
    } else if (!originAllowed) {
      allowed = false;
      blockReason = `The request was sent and the server answered, but the response has no matching Access-Control-Allow-Origin for ${originOf(page)}, so the browser hides it from your JavaScript.`;
    } else if (credWildcard || (net.credentials && !server.allowCredentials)) {
      allowed = false;
      blockReason = credWildcard ? "With cookies included, the server must echo your exact origin, not *." : "With cookies included, the server must also send Access-Control-Allow-Credentials: true.";
    }
  }

  const rtt = net.rtt;
  const timing = {
    dns: net.dnsCached ? 0 : Math.round(rtt * 0.7),
    connect: rtt,
    tls: https ? rtt : 0,
    preflight: needsPreflight ? rtt + 5 : 0,
    request: preflight && !preflight.ok ? 0 : rtt + net.serverMs,
  };
  timing.total = Object.values(timing).reduce((a, b) => a + b, 0);

  const hostHeader = url.port ? `${url.hostname}:${url.port}` : url.hostname;
  const reqLines = [`${method} ${url.pathname}${url.search} HTTP/1.1`, `Host: ${hostHeader}`];
  if (cross) reqLines.push(`Origin: ${originOf(page)}`);
  for (const h of headers) reqLines.push(`${h.name}: ${h.value}`);
  if (net.credentials) reqLines.push("Cookie: session=…");
  if (info.body && body) reqLines.push(`Content-Length: ${new TextEncoder().encode(body).length}`, "", body);

  const [statusText, statusMeaning] = STATUS[status] ?? ["", ""];
  const resLines = [`HTTP/1.1 ${status} ${statusText}`, "Content-Type: application/json"];
  if (cross && originAllowed) resLines.push(`Access-Control-Allow-Origin: ${server.allowOrigin.trim() === "*" ? "*" : originOf(page)}`);
  if (cross && server.allowCredentials) resLines.push("Access-Control-Allow-Credentials: true");
  if (status === 301) resLines.push(`Location: ${parts.origin}/new${url.pathname}`);
  if (status === 429) resLines.push("Retry-After: 30");
  if (![204, 304].includes(status)) resLines.push("", status < 400 ? `{ "ok": true }` : `{ "error": "${statusText}" }`);

  return {
    ok: true,
    url,
    parts,
    method,
    info,
    cross,
    simple,
    reasons,
    needsPreflight,
    preflight,
    allowed,
    blockReason,
    timing,
    status,
    statusText,
    statusMeaning,
    rawRequest: reqLines.join("\n"),
    rawPreflight: needsPreflight
      ? [`OPTIONS ${url.pathname} HTTP/1.1`, `Host: ${hostHeader}`, `Origin: ${originOf(page)}`, `Access-Control-Request-Method: ${method}`, ...(preflight.requestHeaders.length ? [`Access-Control-Request-Headers: ${preflight.requestHeaders.join(", ")}`] : [])].join("\n")
      : null,
    rawResponse: resLines.join("\n"),
    hasBody: info.body && !!body,
  };
}
