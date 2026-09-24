/**
 * HTTP conditional-request evaluation (RFC 9110 §13.1), pure so it can be
 * table-tested. Used by the public content routes only — nothing private
 * carries a validator.
 */

export interface ConditionalHeaders {
  "if-none-match"?: string | readonly string[];
  "if-modified-since"?: string | readonly string[];
}

const opaque = (tag: string) => tag.trim().replace(/^W\//, "");
const joined = (value: string | readonly string[]) => (typeof value === "string" ? value : value.join(","));

/**
 * True when the client's cached copy is current and a 304 may be sent.
 * `If-None-Match` wins when present (weak comparison: a `W/` prefix is
 * ignored on either side, because Caddy's `encode` weakens our strong tag on
 * the wire); `*` matches any current representation. Otherwise
 * `If-Modified-Since` is compared at one-second resolution, the precision of
 * an HTTP date; an unparseable date never matches.
 */
export function notModified(headers: ConditionalHeaders, etag: string, lastModifiedMs: number): boolean {
  const inm = headers["if-none-match"];
  if (inm !== undefined) {
    const current = opaque(etag);
    return joined(inm).split(",").map((t) => t.trim()).filter(Boolean)
      .some((tag) => tag === "*" || opaque(tag) === current);
  }
  const ims = headers["if-modified-since"];
  if (ims === undefined) return false;
  const since = Date.parse(typeof ims === "string" ? ims : (ims[0] ?? ""));
  if (Number.isNaN(since)) return false;
  return Math.floor(lastModifiedMs / 1000) * 1000 <= since;
}
