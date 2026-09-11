import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Your stats",
  description: "XP, streak, daily goal and achievements.",
  robots: { index: false, follow: false }, // personal page
};

export default function StatsLayout({ children }: { children: React.ReactNode }) {
  return children;
}
