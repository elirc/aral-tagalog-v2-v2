import { describe, expect, it } from "vitest";
import { notModified } from "./conditional";

const etag = '"abc123"';
const mtime = Date.UTC(2026, 8, 1, 12, 0, 0, 750); // sub-second part is not representable in an HTTP date
const httpDate = (ms: number) => new Date(ms).toUTCString();

describe("notModified", () => {
  it.each([
    ["exact match", { "if-none-match": '"abc123"' }, true],
    ["one of a list", { "if-none-match": '"zzz", "abc123" ,"yyy"' }, true],
    ["weak tag from the client (Caddy's encode weakens ours)", { "if-none-match": 'W/"abc123"' }, true],
    ["wildcard", { "if-none-match": "*" }, true],
    ["mismatch", { "if-none-match": '"other"' }, false],
    ["unquoted near-miss", { "if-none-match": "abc123" }, false],
    ["empty header", { "if-none-match": "" }, false],
    ["repeated header lines", { "if-none-match": ['"zzz"', '"abc123"'] }, true],
    ["no conditional headers", {}, false],
    ["If-Modified-Since equal (second precision)", { "if-modified-since": httpDate(mtime) }, true],
    ["If-Modified-Since newer", { "if-modified-since": httpDate(mtime + 60_000) }, true],
    ["If-Modified-Since older", { "if-modified-since": httpDate(mtime - 1_000) }, false],
    ["If-Modified-Since garbage", { "if-modified-since": "yesterday-ish" }, false],
    ["If-None-Match mismatch overrides a matching If-Modified-Since",
      { "if-none-match": '"other"', "if-modified-since": httpDate(mtime + 60_000) }, false],
    ["If-None-Match match wins over a stale If-Modified-Since",
      { "if-none-match": '"abc123"', "if-modified-since": httpDate(mtime - 60_000) }, true],
  ] as const)("%s", (_name, headers, expected) => {
    expect(notModified(headers, etag, mtime)).toBe(expected);
  });

  it("compares weakly when our own tag is weak too", () => {
    expect(notModified({ "if-none-match": '"abc123"' }, 'W/"abc123"', mtime)).toBe(true);
  });
});
