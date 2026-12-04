"use client";

import FiniteAutomataLab from "@/labs/cosc421/FiniteAutomataLab";
import GrammarsLab from "@/labs/cosc421/GrammarsLab";
import PushdownAutomataLab from "@/labs/cosc421/PushdownAutomataLab";
import RegularExpressionsLab from "@/labs/cosc421/RegularExpressionsLab";
import TuringMachinesLab from "@/labs/cosc421/TuringMachinesLab";
import MemoryManagementLab from "@/labs/cosc451/MemoryManagementLab";
import VirtualMemoryLab from "@/labs/cosc451/VirtualMemoryLab";

// lesson.lab in lib/programs.js → the client component that runs it.
const LABS = {
  "finite-automata": FiniteAutomataLab,
  "regular-expressions": RegularExpressionsLab,
  grammars: GrammarsLab,
  "pushdown-automata": PushdownAutomataLab,
  "turing-machines": TuringMachinesLab,
  "memory-management": MemoryManagementLab,
  "virtual-memory": VirtualMemoryLab,
};

export default function LabSwitch({ program, course, lesson }) {
  const Lab = LABS[lesson.lab];
  if (!Lab) return <p className="p-10 text-center text-body">This chapter isn't ready yet.</p>;
  return <Lab program={program} course={course} lesson={lesson} />;
}
