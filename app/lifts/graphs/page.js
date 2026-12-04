import GraphsLift from "@/lifts/algorithms/GraphsLift";

export const metadata = {
  title: "Graph Search",
  description: " BFS, DFS and Dijkstra visualized:Run BFS, DFS or Dijkstra on your own graph and watch every visit, frontier and shortest path.",
};

export default function Page() {
  return <GraphsLift />;
}
