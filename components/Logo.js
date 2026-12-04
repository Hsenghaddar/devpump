import Link from "next/link";

// Dumbbell whose plates are curly braces: { — }
export function LogoMark({ className = "h-6 w-6" }) {
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
      <rect x="9" y="14.5" width="14" height="3" rx="1.5" fill="currentColor" opacity="0.55" />
      <path
        d="M9 6c-2.5 0-3 1.5-3 3.5v3c0 1.6-.8 2.6-2.5 3.5 1.7.9 2.5 1.9 2.5 3.5v3C6 24.5 6.5 26 9 26"
        fill="none"
        stroke="var(--accent-bright)"
        strokeWidth="2.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M23 6c2.5 0 3 1.5 3 3.5v3c0 1.6.8 2.6 2.5 3.5-1.7.9-2.5 1.9-2.5 3.5v3c0 2-.5 3.5-3 3.5"
        fill="none"
        stroke="var(--accent-bright)"
        strokeWidth="2.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export default function Logo() {
  return (
    <Link href="/" className="flex items-center gap-2 font-bold tracking-tight text-ink">
      <LogoMark />
      <span className="text-lg">
        dev<span className="text-accent-bright">pump</span>
      </span>
    </Link>
  );
}
