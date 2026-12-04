import ProgramView from "@/components/labs/ProgramView";
import { PROGRAMS } from "@/lib/programs";

export const metadata = {
  title: "Programs: RHU course companions",
  description: "Chapter-by-chapter interactive companions for RHU Computer Science courses.",
};

export default function ProgramsPage() {
  return <ProgramView program={PROGRAMS[0]} />;
}
