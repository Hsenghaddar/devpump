// Programs: course companions. Plain, serializable data only (no components),
// so server pages can read it and pass it to client labs.
//
// Course codes, titles, credits and prerequisites follow the RHU 2026–2027
// Undergraduate Catalog (BSc in Computer Science, pp. 138–149).

export const CATALOG_URL = "https://www.rhu.edu.lb/Library/Assets/Gallery/Files/RHU_Undegraduate_Catalog_2026-2027.pdf";

export const PROGRAMS = [
  {
    slug: "rhu",
    name: "RHU Computer Science",
    school: "Rafik Hariri University",
    blurb:
      "Interactive study companions for the BSc in Computer Science at RHU. Change the input, predict the result, then step through exactly what happens.",
    disclaimer:
      "An independent study companion made by students. Not an official RHU resource. Always follow your instructor's notes and syllabus.",
    courses: [
      {
        code: "COSC 421",
        slug: "cosc-421",
        title: "Theory of Computation",
        credits: 3,
        prereqs: ["COSC 215", "MATH 210"],
        term: "Fall 2026",
        catalogPage: 146,
        tint: "var(--cat-text)",
        summary:
          "Automata, regular and context-free languages, grammars, pushdown automata and Turing machines.",
        topics: [
          "DFAs and NFAs, epsilon transitions",
          "NFA to DFA, DFA minimization",
          "Moore and Mealy machines",
          "Regular expressions and grammars",
          "Closure properties, pumping lemma",
          "Context-free grammars and languages",
          "Pushdown automata",
          "Turing machines",
        ],
        sources: [
          { label: "RHU catalog, p. 146", href: `${CATALOG_URL}#page=146` },
          { label: "Fall 2026 lectures 8–10 (regular expressions, grammars, PDAs)" },
        ],
        relatedLifts: ["regex"],
        lessons: [
          {
            slug: "finite-automata",
            lab: "finite-automata",
            chapter: 1,
            title: "Finite Automata",
            summary: "DFAs, NFAs, ε-closure, subset construction and minimization, all traced on your own input.",
            parts: ["DFA definition and tracing", "Language of a DFA", "NFAs and active state sets", "ε-transitions and ε-closure", "Subset construction (NFA → DFA)", "DFA minimization"],
            minutes: 15,
            status: "live",
          },
          {
            slug: "regular-expressions",
            lab: "regular-expressions",
            chapter: 2,
            title: "Regular Expressions",
            summary: "Notation and precedence, the language of a regex, Thompson's construction to an ε-NFA, and membership.",
            parts: ["∅, ε, union, concatenation, star", "Precedence and parse trees", "The language of a regex", "Thompson's construction (regex → ε-NFA)", "Membership on your string", "Course notation vs JavaScript regex"],
            minutes: 14,
            status: "live",
          },
          {
            slug: "grammars",
            lab: "grammars",
            chapter: 3,
            title: "Grammars",
            summary: "Variables and terminals, leftmost derivations, parse trees, regular vs context-free, nullable variables and removing ε.",
            parts: ["G = (V, T, P, S)", "Leftmost derivation of your string", "Parse trees", "Regular vs context-free", "Nullable variables", "Removing ε-productions"],
            minutes: 13,
            status: "live",
          },
          {
            slug: "pushdown-automata",
            lab: "pushdown-automata",
            chapter: 4,
            title: "Pushdown Automata",
            summary: "Stacks, δ notation, balanced parentheses, 0ⁿ1ⁿ, nondeterminism and why DFAs aren't enough.",
            parts: ["From grammar to stack", "PDA definition and δ rules", "Balanced parentheses on your input", "0ⁿ1ⁿ", "Nondeterminism: even palindromes", "Acceptance", "Why it isn't regular"],
            minutes: 14,
            status: "live",
          },
          {
            slug: "turing-machines",
            lab: "turing-machines",
            chapter: 5,
            title: "Turing Machines",
            summary: "Tape, head and δ(q, a) = (p, b, D), traced move by move; halting, decidability and the Chomsky hierarchy.",
            parts: ["Why go beyond a stack", "The 7-tuple and δ", "Reading a TM table", "Move-by-move run on your input", "Halting: decidable vs recognisable", "The hierarchy and Church–Turing"],
            minutes: 14,
            status: "live",
          },
        ],
      },
      {
        code: "COSC 451",
        slug: "cosc-451",
        title: "Operating Systems",
        credits: 3,
        prereqs: ["COSC 214"],
        term: "Fall 2026",
        catalogPage: 146,
        tint: "var(--cat-security)",
        summary:
          "Processes, threads, scheduling, synchronization, IPC, memory management, I/O and a UNIX case study.",
        topics: [
          "OS structure and operations",
          "Linux and shell scripting",
          "Processes and IPC (pipes)",
          "Threads and CPU scheduling",
          "Synchronization and deadlocks",
          "Memory management and paging",
          "Virtual memory and page replacement",
          "Parallel and distributed computing",
        ],
        sources: [
          { label: "RHU catalog, p. 146", href: `${CATALOG_URL}#page=146` },
          { label: "Fall 2026 syllabus; textbook: Silberschatz, Galvin & Gagne, Operating System Concepts, 8th ed." },
        ],
        relatedLifts: [],
        lessons: [
          { slug: "os-structure", chapter: 1, title: "OS Structure and Linux", summary: "Kernel and user mode, system calls, the shell.", status: "soon" },
          { slug: "processes-ipc", chapter: 2, title: "Processes and IPC", summary: "Process states, fork, pipes and file descriptors.", status: "soon" },
          { slug: "threads-sync", chapter: 3, title: "Threads and Synchronization", summary: "Race conditions, critical sections and semaphores.", status: "soon" },
          { slug: "cpu-scheduling", chapter: 4, title: "CPU Scheduling", summary: "FCFS, SJF and Round Robin with Gantt charts.", status: "soon" },
          {
            slug: "memory-management",
            lab: "memory-management",
            chapter: 5,
            title: "Memory Management",
            summary: "Logical vs physical addresses, base and limit, first/best/worst fit, fragmentation, segmentation and paging.",
            parts: ["Logical vs physical addresses", "Base and limit registers", "Contiguous allocation: first, best, worst fit", "Fragmentation", "Segmentation", "Paging and address translation"],
            minutes: 16,
            status: "live",
          },
          {
            slug: "virtual-memory",
            lab: "virtual-memory",
            chapter: 6,
            title: "Virtual Memory",
            summary: "Demand paging, page faults, FIFO, LRU, Optimal and Clock, Belady's anomaly and thrashing.",
            parts: ["Demand paging", "Handling a page fault", "FIFO, LRU, Optimal, Clock on your input", "Belady's anomaly", "Global vs local replacement", "Thrashing"],
            minutes: 16,
            status: "live",
          },
          { slug: "deadlocks", chapter: 7, title: "Deadlocks", summary: "Wait-for cycles and how lock ordering prevents them.", status: "soon" },
        ],
      },
      ...[
        ["COSC 214", "Introduction to Programming", ["—"], "Types, control flow, functions, arrays, search and sorting, pointers.", "Variable and control-flow traces, arrays, search and basic sorting"],
        ["COSC 215", "Advanced Programming and Data Structures", ["COSC 214"], "OOP, pointers, templates, stacks, queues, lists and trees.", "Stack and queue operations, linked lists, tree traversal, recursion"],
        ["COSC 231", "Database Management Systems", ["COSC 214"], "Data models, relational databases, normalization and query languages.", "Keys and relationships, normalization, a join visualizer"],
        ["COSC 316", "Design and Analysis of Algorithms", ["COSC 215"], "Algorithm design, data structures and complexity analysis.", "Operation counts, sorting traces, dynamic programming"],
        ["COSC 333", "Web Programming", ["COSC 214"], "HTML, CSS, JavaScript and responsive front-end development.", "Layout and responsive preview, DOM events and state"],
        ["COSC 341", "Software Engineering", ["COSC 214"], "Software processes, requirements, project management and UML.", "Requirements, UML and workflows for a small project"],
        ["COSC 351", "Logic Design", ["—"], "Boolean algebra, combinational circuits, flip-flops, registers and counters.", "Truth tables, Boolean simplification, gates, flip-flops"],
        ["COSC 353", "Computer Organization", ["COSC 351"], "Datapath and control, instruction sets, memory hierarchy and pipelining.", "Fetch/decode/execute, cache mapping, simple pipelines"],
        ["COSC 360", "Networking", ["COSC 214"], "Computer networks, protocol design and analysis.", "Packet journey, layering, subnetting"],
        ["COSC 438", "Introduction to Software Testing", ["COSC 341"], "Testing techniques and test design.", "Boundary values, equivalence partitions, test-runner traces"],
        ["COSC 481", "Artificial Intelligence", ["COSC 214"], "Search, knowledge and reasoning.", "Compare search strategies on a graph"],
        ["MATH 210", "Discrete Mathematics", ["—"], "Logic, sets, relations, induction and counting.", "Relations, induction, counting"],
      ].map(([code, title, prereqs, summary, planned]) => ({
        code,
        slug: code.toLowerCase().replace(" ", "-"),
        title,
        credits: 3,
        prereqs,
        summary,
        planned,
        tint: "var(--cat-network)",
        lessons: [],
      })),
    ],
  },
];

export function getProgram(slug) {
  return PROGRAMS.find((p) => p.slug === slug);
}

export function getCourse(programSlug, courseSlug) {
  return getProgram(programSlug)?.courses.find((c) => c.slug === courseSlug);
}

export function getLesson(programSlug, courseSlug, lessonSlug) {
  const course = getCourse(programSlug, courseSlug);
  const lesson = course?.lessons.find((l) => l.slug === lessonSlug && l.status === "live");
  return lesson ? { course, lesson } : null;
}

/** Every live lesson, for search and static generation. */
export function liveLessons() {
  return PROGRAMS.flatMap((p) =>
    p.courses.flatMap((c) =>
      c.lessons
        .filter((l) => l.status === "live")
        .map((l) => ({ program: p.slug, course: c, lesson: l, href: `/programs/${p.slug}/${c.slug}/${l.slug}` }))
    )
  );
}
