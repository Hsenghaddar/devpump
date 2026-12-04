import SqlLift from "@/lifts/sql/SqlLift";

export const metadata = {
  title: "SQL Query Visualizer: see joins and GROUP BY step by step",
  description: "Run SQL on your own tables in the browser. Form check replays the query in real execution order: FROM, JOIN, WHERE, GROUP BY, SELECT.",
};

export default function Page() {
  return <SqlLift />;
}
