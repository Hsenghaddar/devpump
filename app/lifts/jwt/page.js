import JwtLift from "@/lifts/jwt/JwtLift";

export const metadata = {
  title: "JWT Decoder: see how JWTs actually work",
  description:
    "Decode and verify JSON Web Tokens in your browser, then hit Form check to watch the signature get rebuilt and see why tampered tokens fail.",
};

export default function Page() {
  return <JwtLift />;
}
