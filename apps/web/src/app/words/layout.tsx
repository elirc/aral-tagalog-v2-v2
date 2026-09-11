import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Phrasebook",
  description: "Search over a thousand everyday Tagalog words and phrases with English meanings and pronunciation.",
  alternates: { canonical: "/words" },
};

export default function WordsLayout({ children }: { children: React.ReactNode }) {
  return children;
}
