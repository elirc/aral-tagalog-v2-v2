/**
 * Content-Security-Policy for the web app, built as a pure function so
 * next.config.mjs stays declarative and src/lib/csp.test.ts can pin it.
 *
 * Shipped as Report-Only first: violations are logged in the console and
 * nothing is blocked. Switch `reportOnly` off in a separate change once a
 * manual walk of every route shows zero reports.
 *
 * Why `script-src` keeps 'unsafe-inline': the App Router streams per-route
 * inline `self.__next_f.push(...)` flight scripts, so a hash list cannot cover
 * them (and a hash makes browsers ignore 'unsafe-inline'). A nonce needs
 * middleware and turns every static page dynamic — a hosting trade-off, not
 * made here. The other directives still close the exfiltration paths that
 * matter for tokens in localStorage: `connect-src`, `img-src`, `form-action`
 * and `base-uri` limit where an injected script can send them.
 *
 * Why `style-src` keeps 'unsafe-inline': React writes `style` attributes for
 * computed geometry (progress widths, content-authored tier colours).
 */

/** The origin of an absolute API URL, or null when the API is same-origin (e.g. "/api"). */
export function apiOrigin(apiUrl) {
  if (!apiUrl) return null;
  try {
    const url = new URL(apiUrl);
    if (url.protocol !== "http:" && url.protocol !== "https:") return null;
    return url.origin;
  } catch {
    return null; // relative: same origin
  }
}

/**
 * @param {{ apiUrl?: string | null, reportOnly?: boolean }} [options]
 * @returns {{ key: string, value: string }}
 */
export function buildCsp({ apiUrl, reportOnly = true } = {}) {
  const api = apiOrigin(apiUrl);
  const self = ["'self'", ...(api ? [api] : [])].join(" ");
  const directives = [
    "default-src 'self'",
    "script-src 'self' 'unsafe-inline'",
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data:",
    "font-src 'self'",
    // audio clips are served by the API (/content/audio/...)
    `media-src ${self}`,
    `connect-src ${self}`,
    "worker-src 'self'",
    "manifest-src 'self'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
  ];
  return {
    key: reportOnly ? "Content-Security-Policy-Report-Only" : "Content-Security-Policy",
    value: directives.join("; "),
  };
}
