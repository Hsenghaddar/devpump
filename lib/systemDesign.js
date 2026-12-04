// System design lessons ("Gym floor"). Serializable data only.

export const SYSTEM_LESSONS = [
  {
    slug: "caching",
    lab: "caching",
    title: "Caching",
    summary: "Put a fast cache in front of a slow database: hits, misses, LRU eviction and hit ratio, with your traffic.",
    parts: ["Why the database is the bottleneck", "Cache-aside reads", "Hits, misses and LRU eviction", "Hit ratio and average latency", "Invalidation and TTLs"],
    minutes: 8,
    tint: "var(--cat-text)",
  },
  {
    slug: "load-balancing",
    lab: "load-balancing",
    title: "Load Balancing",
    summary: "Spread requests across servers with round robin, least connections or IP hash, and see who gets overloaded.",
    parts: ["One server isn't enough", "What a load balancer does", "Round robin vs least connections vs IP hash", "Your traffic, request by request", "Health checks and sticky sessions"],
    minutes: 8,
    tint: "var(--cat-security)",
  },
  {
    slug: "rate-limiting",
    lab: "rate-limiting",
    title: "Rate Limiting",
    summary: "A token bucket on your request timeline: bursts, refills, 429s, and why fixed windows leak at the boundary.",
    parts: ["Why limit at all", "The token bucket", "Your requests, one by one", "Fixed window and its boundary burst", "Where limits live"],
    minutes: 7,
    tint: "var(--cat-time)",
  },
  {
    slug: "consistent-hashing",
    lab: "consistent-hashing",
    title: "Consistent Hashing",
    summary: "Spread keys over servers so adding one moves only a few keys, not almost all of them.",
    parts: ["hash mod N and its problem", "The hash ring", "Placing your keys", "Adding a server", "Virtual nodes"],
    minutes: 8,
    tint: "var(--cat-encoding)",
  },
];

export const getSystemLesson = (slug) => SYSTEM_LESSONS.find((l) => l.slug === slug);
