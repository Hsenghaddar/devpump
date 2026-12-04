// Single source of truth for every lift (tool) on devpump.
// Drives the landing grid, the Ctrl K search and (later) the sitemap.

import {
  Binary,
  CalendarClock,
  Clock,
  Database,
  GitBranch,
  Shapes,
  Fingerprint,
  GitCompareArrows,
  Globe,
  KeyRound,
  Link2,
  Network,
  Regex,
  Shield,
  ShieldCheck,
  Type,
} from "lucide-react";

export const CATEGORIES = {
  security: "Security & Auth",
  text: "Text & Patterns",
  encoding: "Encoding",
  network: "Network",
  time: "Time",
  workflow: "Dev Workflow",
  data: "Data & SQL",
  algorithms: "Algorithms",
};

/** Category look: a strong (not pale) tint so icons and text stay readable. */
export const CATEGORY_STYLE = {
  security: { tint: "var(--cat-security)", Icon: Shield },
  text: { tint: "var(--cat-text)", Icon: Type },
  encoding: { tint: "var(--cat-encoding)", Icon: Binary },
  network: { tint: "var(--cat-network)", Icon: Network },
  time: { tint: "var(--cat-time)", Icon: Clock },
  workflow: { tint: "var(--cat-workflow)", Icon: GitBranch },
  data: { tint: "var(--cat-data)", Icon: Database },
  algorithms: { tint: "var(--cat-algo)", Icon: Shapes },
};

export const LIFTS = [
  {
    slug: "jwt",
    name: "JWT Decoder",
    tagline: "Decode, verify and tamper-test JSON Web Tokens.",
    formCheck: "Watch the signature get rebuilt and see why a tampered token fails.",
    category: "security",
    status: "live",
    icon: KeyRound,
    about: {
      question: "What is a JWT?",
      what: "A JSON Web Token is a small signed note a server gives you after you log in. Your app sends it back with every request, so the server knows who you are without asking for your password again.",
      points: [
        {
          title: "Where you'll see it",
          text: "Logins in web and mobile apps, single-page apps talking to an API, and “Sign in with Google”. Usually sent in an Authorization: Bearer header or a cookie.",
        },
        {
          title: "What's inside",
          text: "Three parts joined by dots: a header (how it was signed), a payload (who you are, when it expires) and a signature (proof the server made it).",
        },
        {
          title: "What this tool does",
          text: "Decodes any token, checks its expiry, verifies HS256/384/512 signatures with your secret, and lets you try to forge one.",
        },
      ],
      note: "Signed is not encrypted: anyone holding a JWT can read its payload. Never put secrets in it.",
    },
    keywords: ["jwt", "token", "json web token", "decode", "verify", "hs256", "auth"],
  },
  {
    slug: "regex",
    name: "Regex Tester",
    tagline: "Test patterns with live highlighting and capture groups.",
    formCheck: "Watch the regex engine walk your string, backtracking included.",
    category: "text",
    status: "live",
    icon: Regex,
    about: {
      question: "What is a regex?",
      what: "A regular expression is a tiny pattern language for finding text: every email on a page, every date in a log, a word in any case. Almost every programming language and code editor understands it.",
      points: [
        {
          title: "Where you'll see it",
          text: "Form validation, search and replace in your editor, log filters, URL routers and data-cleaning scripts.",
        },
        {
          title: "How it works",
          text: "The pattern is split into tokens. An engine then walks your text one character at a time, and backs up to try again when a guess fails.",
        },
        {
          title: "What this tool does",
          text: "Tests your pattern live with flags, highlights every match and capture group, and traces exactly how the engine found each one.",
        },
      ],
      note: "Nested repeats like (a+)+ can take exponential time on the wrong input and freeze a server.",
    },
    keywords: ["regex", "regular expression", "pattern", "match", "backtracking"],
  },
  {
    slug: "git",
    name: "Git Visualizer",
    tagline: "Type git commands and watch the commit graph change.",
    formCheck: "Replay your commands on the graph: commits, labels, merge vs rebase, reset.",
    category: "workflow",
    status: "live",
    icon: GitBranch,
    about: {
      question: "What is Git, really?",
      what: "Git is a version-control system: it records snapshots of your project so you can go back, branch off to try things, and combine work from many people. Under the hood it's surprisingly simple: a graph of commits plus a few movable labels.",
      points: [
        { title: "Where you'll see it", text: "Every software team, every course project, GitHub, GitLab, and every deploy pipeline." },
        { title: "The mental model", text: "Commits are snapshots that point to their parent. Branches and HEAD are just labels pointing at commits." },
        { title: "What this tool does", text: "Runs commit, branch, switch, merge, rebase, reset and cherry-pick on a simulated repo and draws the graph after every command." },
      ],
      note: "This is a teaching model: it tracks history, not file contents, so there are no merge conflicts here.",
    },
    keywords: ["git", "branch", "merge", "rebase", "commit", "head", "version control", "github"],
  },
  {
    slug: "sql",
    name: "SQL Query Visualizer",
    tagline: "Run SQL on your own tables and see joins, filters and groups.",
    formCheck: "Your query in real execution order: FROM, JOIN row by row, WHERE, GROUP BY, SELECT.",
    category: "data",
    status: "live",
    icon: Database,
    about: {
      question: "What is SQL?",
      what: "SQL is the language for asking questions of relational databases: tables of rows and columns that link to each other by keys. You describe the result you want, and the database works out how to get it.",
      points: [
        { title: "Where you'll see it", text: "Almost every backend: PostgreSQL, MySQL, SQLite, SQL Server, plus analytics tools and data science notebooks." },
        { title: "The tricky parts", text: "Joins (which rows pair up and what happens to the rest), NULL (which never equals anything) and GROUP BY." },
        { title: "What this tool does", text: "Runs SELECT queries with joins, WHERE, GROUP BY, ORDER BY and LIMIT on tables you edit, and replays each stage." },
      ],
      note: "A teaching engine, not a real database: it supports the core of SELECT, not INSERT, subqueries or every function.",
    },
    keywords: ["sql", "join", "left join", "inner join", "group by", "database", "query", "null", "select"],
  },
  {
    slug: "base64",
    name: "Base64 / UTF-8 Inspector",
    tagline: "Encode and decode Base64, and see the bytes behind your text.",
    formCheck: "Text → bytes → bits → 6-bit groups. Why an emoji is 4 bytes.",
    category: "encoding",
    status: "soon",
    icon: Binary,
    keywords: ["base64", "utf-8", "encode", "decode", "bytes"],
  },
  {
    slug: "hash",
    name: "Hash Generator",
    tagline: "SHA-256, SHA-1, MD5 and friends.",
    formCheck: "The avalanche effect: change one character and watch half the bits flip.",
    category: "security",
    status: "soon",
    icon: Fingerprint,
    keywords: ["hash", "sha256", "md5", "checksum"],
  },
  {
    slug: "cron",
    name: "Cron Builder",
    tagline: "Build and read cron expressions.",
    formCheck: "Your schedule as a timeline, with the timezone and DST traps shown.",
    category: "time",
    status: "soon",
    icon: CalendarClock,
    keywords: ["cron", "schedule", "crontab"],
  },
  {
    slug: "cidr",
    name: "CIDR / Subnet Calculator",
    tagline: "Ranges, masks and host counts.",
    formCheck: "A visual bit mask splitting network bits from host bits.",
    category: "network",
    status: "soon",
    icon: Network,
    keywords: ["cidr", "subnet", "ip", "netmask"],
  },
  {
    slug: "http",
    name: "HTTP Request Inspector",
    tagline: "Build a request and see URL parts, CORS, status codes and timing.",
    formCheck: "Follow your request hop by hop: DNS, TCP, TLS, preflight, request, response.",
    category: "network",
    status: "live",
    icon: Link2,
    about: {
      question: "What happens when you send an HTTP request?",
      what: "HTTP is the plain-text conversation between a browser (or app) and a server: a method and path go out, a status code and body come back. Before that, the browser has to find the server, connect, and secure the line, and the browser enforces CORS on what your code may read.",
      points: [
        { title: "Where you'll see it", text: "Every fetch() call, every API, every page load, and every “blocked by CORS policy” error in your console." },
        { title: "What trips people up", text: "Why some requests send an extra OPTIONS first, why 401 isn't 403, and why curl works when the browser doesn't." },
        { title: "What this tool does", text: "Models your request: URL anatomy, method rules, the CORS decision with server settings you control, raw request and response text, and timing." },
      ],
      note: "Nothing is actually sent: this simulates what the browser and server would do, so it works for any URL.",
    },
    keywords: ["http", "https", "get", "post", "cors", "preflight", "status code", "404", "request", "url", "headers", "rest", "api"],
  },
  {
    slug: "dns",
    name: "DNS Lookup",
    tagline: "Query A, AAAA, MX, TXT and CNAME records.",
    formCheck: "Your domain's real resolution path: root → TLD → authoritative.",
    category: "network",
    status: "soon",
    icon: Globe,
    keywords: ["dns", "lookup", "records", "domain"],
  },
  {
    slug: "password",
    name: "Password Strength",
    tagline: "How strong is it, really?",
    formCheck: "Crack-time race: bcrypt vs. MD5 on modern GPUs.",
    category: "security",
    status: "soon",
    icon: ShieldCheck,
    keywords: ["password", "strength", "entropy", "bcrypt"],
  },
  {
    slug: "diff",
    name: "Diff Checker",
    tagline: "Compare two texts side by side.",
    formCheck: "The LCS diff algorithm animated on your two texts.",
    category: "text",
    status: "soon",
    icon: GitCompareArrows,
    keywords: ["diff", "compare", "text"],
  },
];

export const liveLifts = LIFTS.filter((l) => l.status === "live");

export function getLift(slug) {
  return LIFTS.find((l) => l.slug === slug);
}
