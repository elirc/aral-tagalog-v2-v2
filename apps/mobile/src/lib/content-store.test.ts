import { beforeEach, describe, expect, it, vi } from "vitest";
import type { ProgressEvent } from "@aral/core";
import { connection, database, hooks, statements } from "./testing/expo-sqlite-node";
import {
  activeContentVersion,
  commitSync,
  kvGet,
  kvSet,
  outboxAdd,
  outboxAll,
  pruneContentVersions,
  readContentFile,
  saveContentVersion,
  switchUser,
} from "./storage";

// Real SQL over node:sqlite, with expo-sqlite's one shared connection and a
// yield before every async statement (see testing/expo-sqlite-node.ts).
vi.mock("expo-sqlite", () => import("./testing/expo-sqlite-node"));

const COURSE = "en-tl";
const SHIPPED = 8;
const bootstrap = (version: number, id = COURSE) => ({ id, version, indexFile: "index-00000000000000000000.json" });
const filesFor = (version: number, count = 4) =>
  new Map(Array.from({ length: count }, (_, i) => [`unit-${String(i).padStart(20, "0")}.json`, JSON.stringify({ courseId: COURSE, version, n: i })]));
const event = (id: string): ProgressEvent => ({ id, type: "hearts_lost", occurredAt: 1, count: 1 });

/** Run `write` on the "JS thread" right before the Nth content-file insert executes. */
function between(nth: number, write: () => void) {
  let seen = 0;
  const errors: unknown[] = [];
  hooks.beforeAsync = (sql) => {
    if (!sql.startsWith("INSERT OR REPLACE INTO content_files")) return;
    if (++seen === nth) {
      try { write(); } catch (error) { errors.push(error); }
    }
  };
  return errors;
}

beforeEach(() => {
  vi.restoreAllMocks();
  hooks.beforeAsync = null;
  statements.length = 0;
  database.execSync("DELETE FROM kv; DELETE FROM outbox; DELETE FROM content_versions; DELETE FROM content_files;");
});

describe("downloaded content store (M-01, M-04, M-08)", () => {
  it("lets progress writes run mid-download, and both the write and every content file persist", async () => {
    // The M-01 interleaving: a lesson answer (outboxAdd), a sync commit and an
    // account switch all open a synchronous transaction while the multi-second
    // content write is between two inserts. Before the fix the first of these
    // threw "cannot start a transaction within a transaction", its ROLLBACK
    // undid the content already written, and the version marker still landed.
    const files = filesFor(9, 6);
    const errors = between(2, () => outboxAdd([event("answer")]));
    await saveContentVersion(9, bootstrap(9), files);
    expect(errors).toEqual([]);
    expect(outboxAll()).toEqual([event("answer")]);
    for (const [file, body] of files) expect(await readContentFile(9, file)).toEqual(JSON.parse(body));
    expect(activeContentVersion(SHIPPED, COURSE)).toEqual({ version: 9, bootstrap: bootstrap(9) });
  });

  it("survives every synchronous progress writer at different points of the write", async () => {
    const files = filesFor(9, 5);
    let seen = 0;
    const errors: unknown[] = [];
    hooks.beforeAsync = (sql) => {
      if (!sql.startsWith("INSERT OR REPLACE INTO content_files")) return;
      seen++;
      try {
        if (seen === 1) outboxAdd([event("a"), event("b")]);
        if (seen === 3) commitSync({ ...(kvGet("baseline") ?? {}), xpTotal: 5 } as never, ["a"]);
        if (seen === 5) switchUser({ accessToken: "t", refreshToken: "r", user: { id: "u1", email: "u@x", tz: "UTC", displayName: null } });
      } catch (error) { errors.push(error); }
    };
    await saveContentVersion(9, bootstrap(9), files);
    expect(errors).toEqual([]);
    expect(outboxAll().map((e) => e.id)).toEqual(["b"]);
    expect(kvGet<{ user: { id: string } }>("auth")?.user.id).toBe("u1");
    expect(activeContentVersion(SHIPPED, COURSE)?.version).toBe(9);
  });

  it("never opens a transaction for the content write", async () => {
    await saveContentVersion(9, bootstrap(9), filesFor(9));
    await pruneContentVersions([9]);
    expect(statements.filter((sql) => /^\s*(BEGIN|COMMIT|ROLLBACK)/i.test(sql))).toEqual([]);
  });

  it("never selects an incomplete version", async () => {
    await saveContentVersion(9, bootstrap(9), filesFor(9));
    // a save that dies after two inserts (crash, disk full, killed app)
    const original = database.runAsync;
    let inserts = 0;
    vi.spyOn(database, "runAsync").mockImplementation(async (sql: string, ...params) => {
      if (sql.startsWith("INSERT OR REPLACE INTO content_files") && ++inserts > 2) throw new Error("disk full");
      return original(sql, ...params);
    });
    await expect(saveContentVersion(10, bootstrap(10), filesFor(10))).rejects.toThrow("disk full");
    vi.restoreAllMocks();
    // the previous selection is unchanged and still fully readable
    expect(activeContentVersion(SHIPPED, COURSE)?.version).toBe(9);
    for (const file of filesFor(9).keys()) expect(await readContentFile(9, file)).not.toBeNull();
    // and the partial version is pruned at the next launch
    await pruneContentVersions([9]);
    expect(connection.prepare("SELECT COUNT(*) AS n FROM content_files WHERE version = 10").get()).toEqual({ n: 0 });
    expect(connection.prepare("SELECT COUNT(*) AS n FROM content_versions WHERE version = 10").get()).toEqual({ n: 0 });
  });

  it("leaves a version incomplete when a row went missing under it", async () => {
    // e.g. an insert absorbed into a concurrent sync transaction that rolled back
    const files = filesFor(9, 3);
    hooks.beforeAsync = (sql) => {
      if (sql.startsWith("UPDATE content_versions")) connection.prepare("DELETE FROM content_files WHERE version = 9 AND file = ?").run([...files.keys()][1]!);
    };
    await expect(saveContentVersion(9, bootstrap(9), files)).rejects.toThrow("not stored completely");
    expect(activeContentVersion(SHIPPED, COURSE)).toBeNull();
  });

  it("keeps the running version readable while a newer one is saved, until pruned", async () => {
    await saveContentVersion(9, bootstrap(9), filesFor(9));
    await saveContentVersion(10, bootstrap(10), filesFor(10));
    // M-04: the old layout deleted every content row before writing the new one
    for (const file of filesFor(9).keys()) expect(await readContentFile(9, file)).toEqual(expect.objectContaining({ version: 9 }));
    expect(activeContentVersion(SHIPPED, COURSE)?.version).toBe(10);
    await pruneContentVersions([10]);
    for (const file of filesFor(9).keys()) expect(await readContentFile(9, file)).toBeNull();
    expect(await readContentFile(10, [...filesFor(10).keys()][0]!)).toEqual(expect.objectContaining({ version: 10 }));
  });

  it("prunes legacy kv content rows and keeps unrelated keys", async () => {
    kvSet("contentVersion", 9);
    kvSet("content:9:bootstrap", bootstrap(9));
    kvSet("content:9:unit-00000000000000000000.json", { x: 1 });
    kvSet("theme", "dark");
    await pruneContentVersions([]);
    expect(kvGet("contentVersion")).toBeNull();
    expect(kvGet("content:9:bootstrap")).toBeNull();
    expect(kvGet("content:9:unit-00000000000000000000.json")).toBeNull();
    expect(kvGet("theme")).toBe("dark");
  });

  it("ignores versions that are not newer than shipped or belong to another course", async () => {
    await saveContentVersion(8, bootstrap(8), filesFor(8));
    await saveContentVersion(11, bootstrap(11, "en-es"), filesFor(11));
    expect(activeContentVersion(SHIPPED, COURSE)).toBeNull();
    // a mismatched bootstrap version inside the row is rejected too
    await saveContentVersion(12, bootstrap(99), filesFor(12));
    expect(activeContentVersion(SHIPPED, COURSE)).toBeNull();
    await saveContentVersion(9, bootstrap(9), filesFor(9));
    expect(activeContentVersion(SHIPPED, COURSE)?.version).toBe(9);
  });

  it("re-saving a version replaces its files", async () => {
    await saveContentVersion(9, bootstrap(9), filesFor(9, 4));
    await saveContentVersion(9, bootstrap(9), filesFor(9, 2));
    expect(connection.prepare("SELECT COUNT(*) AS n FROM content_files WHERE version = 9").get()).toEqual({ n: 2 });
    expect(activeContentVersion(SHIPPED, COURSE)?.version).toBe(9);
  });
});
