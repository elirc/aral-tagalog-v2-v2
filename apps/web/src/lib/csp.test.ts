import { describe, expect, it } from "vitest";
// plain .mjs beside next.config.mjs (allowJs types it)
import { apiOrigin, buildCsp } from "../../csp.mjs";

const directive = (value: string, name: string) => value.split("; ").find((d) => d.startsWith(`${name} `));

describe("buildCsp", () => {
  it("adds nothing for a same-origin API", () => {
    const { value } = buildCsp({ apiUrl: "/api" });
    expect(directive(value, "connect-src")).toBe("connect-src 'self'");
    expect(directive(value, "media-src")).toBe("media-src 'self'");
    expect(apiOrigin(undefined)).toBeNull();
  });

  it("allows only the origin (no path) of an absolute API", () => {
    const { value } = buildCsp({ apiUrl: "https://api.example.com/v1/" });
    expect(directive(value, "connect-src")).toBe("connect-src 'self' https://api.example.com");
    expect(directive(value, "media-src")).toBe("media-src 'self' https://api.example.com");
    expect(value).not.toContain("/v1");
  });

  it("ignores non-http API values", () => {
    expect(apiOrigin("javascript:alert(1)")).toBeNull();
  });

  it("blocks framing, plugins and base/form hijacking; never allows eval", () => {
    const { value } = buildCsp({ apiUrl: "/api" });
    expect(value).toContain("frame-ancestors 'none'");
    expect(value).toContain("object-src 'none'");
    expect(value).toContain("base-uri 'self'");
    expect(value).toContain("form-action 'self'");
    expect(value).not.toContain("unsafe-eval");
    expect(value).not.toContain("*");
  });

  it("is report-only unless enforcement is asked for", () => {
    expect(buildCsp({ apiUrl: "/api" }).key).toBe("Content-Security-Policy-Report-Only");
    expect(buildCsp({ apiUrl: "/api", reportOnly: false }).key).toBe("Content-Security-Policy");
  });
});
