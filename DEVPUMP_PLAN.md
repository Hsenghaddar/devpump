# devpump: Project Plan & Handoff

> Paste this whole file into any AI chat or tool to continue where we left off.

---

## 1. The idea (one sentence)

**devpump is a free, browser-based developer toolbox where every tool has a "Form check" mode: an animated, step-by-step walkthrough of how it works, played on the user's OWN input.**

Example: paste your JWT, and it decodes like jwt.io. Hit **Form check** and an animation shows header.payload.signature, recomputes the signature live, and shows why a tampered token fails.

## 2. Inspiration and why this is a gap

| Site | What it does well | What it lacks |
|---|---|---|
| https://jellykit.site | 547 browser tools in 12 categories, local processing, ⌘K search, sponsors + "Buy me a coffee" | Teaches nothing: use a tool and leave |
| https://itlead.org/system-design/request-lifecycle | 40-lesson visual course with a step player (Back/Next, Replay, keyboard ←/→/R/Space), timing diagram, "Key idea" callouts, progress tracking | Only found by people already looking for a course; not a tool |

**Our combo = JellyKit's traffic model (people search "jwt decoder") + itlead's teaching model (step-by-step visual lessons).**

### Existing competitors (research done 2026-12-04)
- Single "tool that explains" sites prove the model works: crontab.guru, regex101, regexper, cidr.xyz, jwt.io. Each covers only ONE tool.
- Visual explainers already exist and are good, so link to them instead of rebuilding at first:
  - Git: Learn Git Branching
  - LLMs: Transformer Explainer (poloclub), Brendan Bycroft's LLM Visualization
  - Raft: RaftScope, The Secret Lives of Data
  - Concurrency: The Deadlock Empire
  - Algorithms: VisuAlgo
- System design sandboxes: many small attempts (SysDesignLab, FlowFrame), none dominant.
- ByteByteGo and System Design 101 are static infographics, not interactive.
- **Nobody found that does a unified toolbox where every tool has an explain mode on the user's own data.**

## 3. Brand

- **Name:** devpump (the name looked unused in a quick web search on 2026-12-04)
- **TODO:** buy the domain (devpump.dev / .io / .com / .site) and claim @devpump on X, Instagram, TikTok and GitHub
- **Taglines:** "Get your dev reps in." / "Tools that make your brain swole." / "Every tool. Every rep. Every gain."
- **Logo idea:** a dumbbell with `{ }` braces as the weights, or a flexed arm made from a `>_` cursor
- **Vibe:** lowercase, playful, social-media aura, gym theme

### Gym vocabulary used across the site
| Normal term | devpump term |
|---|---|
| Tools | **Lifts** |
| Explain mode | **Form check** |
| Courses | **Programs** (e.g. "Auth Program") |
| Progress | **Gains** |
| Streak | **Gym streak 🔥** |
| Leaderboard | **PR board** (PR = personal record AND pull request) |
| Hard topics | **Heavy day** |

## 4. MVP scope (version 1)

**Rule: 10 excellent lifts, not 500 shallow ones. Quality is the moat.**

### Phase 1: foundation + first 2 lifts
1. Landing page (hero, tagline, lift grid, ⌘K search)
2. Shared **StepPlayer** component (itlead-style player, reused by every Form check)
3. **JWT decoder + Form check**
4. **Regex tester + Form check**

### Phase 2: the rest of the first 10 lifts
| Lift (tool) | Form check (what the animation shows on the user's input) |
|---|---|
| Base64 / UTF-8 inspector | text → bytes → bits → 6-bit groups → chars; why an emoji is 4 bytes |
| Hash generator | avalanche effect: change 1 char and watch the bits flip; why not SHA-256 for passwords |
| Cron builder | timeline of the next 20 runs; timezone/DST gotchas |
| CIDR / subnet calculator | visual bit mask; network vs. host bits |
| URL / HTTP inspector | URL broken into parts, then a request-lifecycle timeline |
| DNS lookup | real resolution path root → TLD → authoritative, with TTLs (uses DNS-over-HTTPS) |
| Password strength | crack-time animation: bcrypt vs. MD5 |
| Diff checker | LCS algorithm animated on the user's two texts |

### Phase 3: more lifts and Programs
- SQL formatter + visual query plan (index toggle)
- CORS / headers checker with a preflight simulation
- Cookie inspector with "play attacker" mode (HttpOnly / SameSite / Secure)
- Image compressor showing JPEG 8×8 blocks and quantization
- Color contrast + color-blindness preview
- **Programs** (courses) that chain lifts together, e.g.:
  - **Auth Program:** cookies → sessions → JWT → OAuth/PKCE (with attack mode)
  - **Request Lifecycle Program:** URL → DNS → TCP/TLS → load balancer → cache → DB → response
  - **Data Program:** encoding → hashing → SQL plans → indexes

### Phase 4: retention + money
- Accounts (optional), gains tracking, gym streaks, PR board
- Sponsors block (JellyKit model), "Buy me a coffee"
- Paid: premium Programs, interview labs ("design X, then we simulate load"), certificates

## 5. Tech stack (recommended)

- **Framework:** Next.js (App Router) + TypeScript
- **Styling:** Tailwind CSS
- **Animation:** Framer Motion (UI/steps), SVG for diagrams
- **Search:** ⌘K command palette (cmdk library)
- **Processing:** everything client-side by default (privacy selling point: "nothing leaves your browser")
- **Edge functions (only where the browser can't):** Cloudflare Workers or Vercel Edge, e.g. real HTTP timing. DNS works from the browser via DoH (https://cloudflare-dns.com/dns-query).
- **Hosting:** Vercel or Cloudflare Pages
- **Later:** Supabase (auth + progress), Stripe (paid Programs)

## 6. Architecture

### Folder structure
```
devpump/
  app/
    page.tsx                  # landing
    lifts/
      jwt/page.tsx
      regex/page.tsx
      ...
    programs/                 # phase 3
  components/
    StepPlayer/               # shared Form check player
    LiftShell.tsx             # layout: tool panel + "Form check" toggle
    CommandPalette.tsx        # ⌘K
  lifts/
    jwt/
      tool.tsx                # the usable tool
      steps.ts                # builds Form check steps FROM the user's input
      visuals.tsx             # SVG/animations for each step
    regex/
      ...
  lib/
    registry.ts               # list of all lifts (name, slug, category, keywords) → grid, search, SEO
```

### StepPlayer spec (the core reusable piece)
- Input: an array of steps generated from the user's data:
  ```ts
  type Step = {
    title: string;          // "Split the token into 3 parts"
    body: string;           // short explanation
    keyIdea?: string;       // "Key idea" callout
    visual: ReactNode;      // animated SVG for this step
  };
  ```
- Controls: Back / Next / Replay / Pause, "Step X of N", progress bar
- Keyboard: ← → step, R replay, Space pause
- Sidebar list of step titles (clickable)
- Re-generates steps live when the user edits their input

### Each lift page layout
- Top: tool (input → output), works instantly
- Big **"Form check 💪"** button that opens the StepPlayer, using the current input
- Bottom: "Related lifts" and "Part of the ___ Program" links (internal linking for SEO and retention)

### SEO
- One page per lift with a clean slug (`/lifts/jwt-decoder`)
- Title pattern: "JWT Decoder: see how JWT works | devpump"
- Use the registry to generate the sitemap automatically

## 7. Detailed specs for the first 2 lifts

### JWT decoder
- **Tool:** paste a token → colored header / payload / signature; decoded JSON; exp/iat shown as human dates; "expired" badge; optional secret field to verify HS256 (Web Crypto API)
- **Form check steps:**
  1. A JWT is 3 base64url parts split by dots (highlight each part in color)
  2. Decode the header → algorithm (alg) and type
  3. Decode the payload → claims; explain exp / iat / sub
  4. "Payload is NOT encrypted": anyone can read it
  5. The signature = HMAC(header.payload, secret), animated live
  6. Tamper demo: the user edits one payload character and the signature no longer matches ❌
  7. Key idea recap: signed ≠ encrypted; never put secrets in a JWT

### Regex tester
- **Tool:** pattern + flags + test string → live highlighted matches, capture groups table
- **Form check steps:**
  1. Break the pattern into tokens (literal, class, quantifier, group, anchor)
  2. Show it as a railroad diagram / state machine
  3. Step the engine through the user's string character by character (pointer animation)
  4. Show backtracking when a path fails
  5. Show the match result + groups
  6. Optional "Heavy day" demo: catastrophic backtracking with `(a+)+$`
- Note: step 3/4 needs a small custom regex engine (a backtracking matcher for a supported subset) so we can record each step. Fall back to native RegExp for the actual matching.

## 8. Open decisions
- [ ] Final domain (.dev / .io / .com / .site)
- [ ] Next.js vs. Astro (default: Next.js)
- [ ] Color theme / visual style (dark-first? gym-neon accent?)
- [ ] Accounts in v1 or later (default: later; v1 is fully anonymous with localStorage favorites/streak)

## 9. Next action

**Scaffold the Next.js project → build the landing page → build StepPlayer → build the JWT lift with Form check → build the Regex lift with Form check.**

### Prompt to resume in a new chat
> I'm building **devpump**, a browser-based dev toolbox where every tool ("lift") has a "Form check" mode that animates step by step how it works, using the user's own input (gym-themed brand). Read the plan below and start Phase 1: scaffold Next.js + TypeScript + Tailwind + Framer Motion, build the landing page, the shared StepPlayer component, then the JWT decoder lift with Form check. [paste this file]
