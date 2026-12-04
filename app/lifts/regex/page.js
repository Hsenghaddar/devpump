import RegexLift from "@/lifts/regex/RegexLift";

export const metadata = {
  title: "Regex Tester: watch the regex engine work",
  description:
    "Test regular expressions with live highlighting and capture groups, then hit Form check to watch the engine walk your string, backtracking included.",
};

export default function Page() {
  return <RegexLift />;
}
