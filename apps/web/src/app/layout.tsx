import type { Metadata, Viewport } from "next";
import { colors, darkColors } from "@aral/ui";
import { RouteFocus } from "@/components/RouteFocus";
import { ProgressProvider } from "@/lib/progress";
import { isIndexable, SITE_NAME, siteUrl } from "@/lib/site";
import "@aral/ui/tokens.css";
import "./globals.css";

const DESCRIPTION =
  "Learn Tagalog with short lessons, everyday conversations, a searchable phrasebook, and practice that follows your progress. Free, no account needed.";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl()),
  title: { default: "Aral — Learn Tagalog", template: `%s · ${SITE_NAME}` },
  description: DESCRIPTION,
  applicationName: SITE_NAME,
  alternates: { canonical: "/" },
  openGraph: { type: "website", siteName: SITE_NAME, title: "Aral — Learn Tagalog", description: DESCRIPTION, locale: "en_US" },
  twitter: { card: "summary", title: "Aral — Learn Tagalog", description: DESCRIPTION },
  // previews and bare localhost builds are never indexed (see lib/site.ts)
  robots: isIndexable() ? { index: true, follow: true } : { index: false, follow: false },
};

// Browser chrome follows the app palette in both themes, read from the
// shared tokens (`primary` light, `bg` dark) — server-only, no client cost.
export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: colors.primary },
    { media: "(prefers-color-scheme: dark)", color: darkColors.bg },
  ],
  width: "device-width",
  initialScale: 1,
};

// Runs before first paint so a saved dark preference never flashes light.
// No saved choice → follow the OS preference.
const themeInit = `(function(){try{var t=localStorage.getItem("aral.theme");if(t==="dark"||(!t&&matchMedia("(prefers-color-scheme: dark)").matches))document.documentElement.dataset.theme="dark";}catch(e){}})()`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeInit }} />
      </head>
      <body>
        <a className="skip-link" href="#main-content">Skip to content</a>
        <noscript>
          <div className="container">
            <div className="center-card">
              <h1 className="page-title">Aral — Learn Tagalog</h1>
              <p>
                Aral is a free app for learning Tagalog with short, game-like lessons. It needs JavaScript to
                run the lessons and save your progress — please enable it (or allow this site in your
                script-blocking extension) and reload.
              </p>
            </div>
          </div>
        </noscript>
        <ProgressProvider>
          <RouteFocus />
          {children}
        </ProgressProvider>
      </body>
    </html>
  );
}
