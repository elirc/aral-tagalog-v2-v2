import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Log in",
  description: "Log in to sync your Tagalog progress across devices.",
  robots: { index: false, follow: false },
};

export default function LoginLayout({ children }: { children: React.ReactNode }) {
  return children;
}
