import GitLift from "@/lifts/git/GitLift";

export const metadata = {
  title: "Git Visualizer: see branches, merges and rebases",
  description: "Type git commands and watch the commit graph change. Form check replays each command and explains merge vs rebase, HEAD and reset.",
};

export default function Page() {
  return <GitLift />;
}
