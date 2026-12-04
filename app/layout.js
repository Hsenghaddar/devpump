import { Inter, Geist_Mono } from "next/font/google";
import Header from "@/components/Header";
import Sidebar from "@/components/Sidebar";
import Motion from "@/components/Motion";
import { LogoMark } from "@/components/Logo";
import "./globals.css";

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata = {
  title: {
    default: "devpump: get your dev reps in",
    template: "%s | devpump",
  },
  description:
    "Free browser dev tools that show you how they work. Paste your data, hit Form check, and watch it get explained step by step.",
};

export default function RootLayout({ children }) {
  return (
    <html lang="en" className={`${inter.variable} ${geistMono.variable} h-full antialiased`}>
      <body className="flex min-h-full font-sans">
        <Sidebar />
        <div className="flex min-w-0 flex-1 flex-col">
          <Header />
          <main className="flex-1">
            <Motion>{children}</Motion>
          </main>
          <footer className="border-t-2 border-ink bg-ink text-white/80">
            <div className="mx-auto flex max-w-6xl items-center gap-2 px-4 py-8 text-sm">
              <LogoMark className="h-4 w-4" />
              <span>devpump: every tool, every rep, every gain.</span>
              <span className="ml-auto">Everything runs in your browser.</span>
            </div>
          </footer>
        </div>
      </body>
    </html>
  );
}
