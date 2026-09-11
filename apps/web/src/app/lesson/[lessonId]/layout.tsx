import type { Metadata } from "next";

// The page sets document.title to the lesson's own title once the course
// index has loaded on the client; this is the server-rendered default.
export const metadata: Metadata = {
  title: "Lesson",
  description: "A short Tagalog lesson.",
  robots: { index: false, follow: false }, // lessons unlock in order; not a landing page
};

export default function LessonLayout({ children }: { children: React.ReactNode }) {
  return children;
}
