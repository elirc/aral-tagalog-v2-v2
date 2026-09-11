import type { MetadataRoute } from "next";

// Colours mirror packages/ui/src/index.ts (light `bg` and `primary`).
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "Aral — Learn Tagalog",
    short_name: "Aral",
    description: "Learn Tagalog with short lessons, a phrasebook and daily practice.",
    start_url: "/",
    display: "standalone",
    background_color: "#ffffff",
    theme_color: "#58a700",
    lang: "en",
    icons: [
      // SVG scales to every size; add raster fallbacks (192/512 maskable PNG)
      // when a rasteriser is available in the build.
      { src: "/icon.svg", sizes: "any", type: "image/svg+xml", purpose: "any" },
    ],
  };
}
