import { describe, expect, it } from "vitest";
import { DEFAULT_SITE_URL, isIndexable, siteUrl } from "./site";

describe("site origin and indexing decision", () => {
  it("normalizes the configured origin and falls back to localhost", () => {
    expect(siteUrl({})).toBe(DEFAULT_SITE_URL);
    expect(siteUrl({ NEXT_PUBLIC_SITE_URL: "https://aral.example.com/" })).toBe("https://aral.example.com");
    expect(siteUrl({ NEXT_PUBLIC_SITE_URL: "https://aral.example.com/some/path?x=1" })).toBe("https://aral.example.com");
    expect(siteUrl({ NEXT_PUBLIC_SITE_URL: "not a url" })).toBe(DEFAULT_SITE_URL);
    expect(siteUrl({ NEXT_PUBLIC_SITE_URL: "ftp://aral.example.com" })).toBe(DEFAULT_SITE_URL);
  });

  it("indexes only a declared HTTPS production origin", () => {
    expect(isIndexable({})).toBe(false);
    expect(isIndexable({ NEXT_PUBLIC_SITE_URL: "http://aral.example.com" })).toBe(false);
    expect(isIndexable({ NEXT_PUBLIC_SITE_URL: "https://aral.example.com" })).toBe(true);
    // a Vercel preview must never be crawled even with the production origin configured
    expect(isIndexable({ NEXT_PUBLIC_SITE_URL: "https://aral.example.com", VERCEL_ENV: "preview" })).toBe(false);
    expect(isIndexable({ NEXT_PUBLIC_SITE_URL: "https://aral.example.com", VERCEL_ENV: "production" })).toBe(true);
  });
});
