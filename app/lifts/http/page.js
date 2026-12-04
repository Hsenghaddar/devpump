import HttpLift from "@/lifts/http/HttpLift";

export const metadata = {
  title: "HTTP Request Inspector: CORS, status codes and timing",
  description: "Build an HTTP request and see its URL parts, CORS preflight decision, raw request and response, and a hop-by-hop journey: DNS, TCP, TLS, request.",
};

export default function Page() {
  return <HttpLift />;
}
