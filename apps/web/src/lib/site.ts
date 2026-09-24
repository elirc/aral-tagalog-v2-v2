/**
 * Canonical site origin and the "may search engines index this deployment?"
 * decision, shared by robots, the sitemap and metadata. Pure so it can be
 * unit-tested; read env once at the call site and pass it in.
 */
/** Product name: the title template suffix and every place the brand is spelled out. */
export const SITE_NAME = "Aral";

export const DEFAULT_SITE_URL = "http://localhost:3000";

export interface SiteEnv {
  NEXT_PUBLIC_SITE_URL?: string;
  VERCEL_ENV?: string;
  NODE_ENV?: string;
}

/** Absolute origin with no trailing slash; falls back to localhost for dev builds. */
export function siteUrl(env: SiteEnv = process.env as SiteEnv): string {
  const raw = env.NEXT_PUBLIC_SITE_URL?.trim();
  if (!raw) return DEFAULT_SITE_URL;
  try {
    const parsed = new URL(raw);
    if (!["http:", "https:"].includes(parsed.protocol)) return DEFAULT_SITE_URL;
    return parsed.origin;
  } catch {
    return DEFAULT_SITE_URL;
  }
}

/**
 * Only a deployment that declares its public HTTPS origin, and is not a
 * Vercel preview, is allowed to be indexed. A preview or a bare localhost
 * build that gets crawled is a hard-to-undo mistake, so the default is no.
 */
export function isIndexable(env: SiteEnv = process.env as SiteEnv): boolean {
  if (env.VERCEL_ENV === "preview") return false;
  const origin = siteUrl(env);
  return origin !== DEFAULT_SITE_URL && origin.startsWith("https://");
}
