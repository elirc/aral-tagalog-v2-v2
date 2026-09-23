import * as SQLite from "expo-sqlite";
import type { ProgressEvent, UserProgress } from "@aral/core";
import type { AuthTokens } from "./api";

/**
 * Device persistence (OFF-01/OFF-02):
 *  - kv: active auth, progress baseline, account progress archives, preferences
 *  - outbox: progress events awaiting sync, flushed by the sync worker
 *  - content_versions / content_files: downloaded course versions (OFF-04)
 *
 * One connection serves every caller, and expo-sqlite's sync and async APIs
 * share it: an async `BEGIN` would absorb — and a sync `BEGIN` would collide
 * with — whatever the other side runs meanwhile. So only the short synchronous
 * progress writes use transactions; the long content write never does.
 */
const db = SQLite.openDatabaseSync("aral.db");

db.execSync(`
  CREATE TABLE IF NOT EXISTS kv (key TEXT PRIMARY KEY, value TEXT NOT NULL);
  CREATE TABLE IF NOT EXISTS outbox (
    id TEXT PRIMARY KEY,
    payload TEXT NOT NULL,
    created_at INTEGER NOT NULL
  );
  CREATE TABLE IF NOT EXISTS content_versions (
    version INTEGER PRIMARY KEY,
    bootstrap TEXT NOT NULL,
    complete INTEGER NOT NULL DEFAULT 0
  );
  CREATE TABLE IF NOT EXISTS content_files (
    version INTEGER NOT NULL,
    file TEXT NOT NULL,
    body TEXT NOT NULL,
    PRIMARY KEY (version, file)
  );
`);

export function kvGet<T>(key: string): T | null {
  const row = db.getFirstSync<{ value: string }>("SELECT value FROM kv WHERE key = ?", key);
  if (!row) return null;
  try {
    return JSON.parse(row.value) as T;
  } catch {
    return null;
  }
}

export function kvSet(key: string, value: unknown): void {
  if (value === null || value === undefined) {
    db.runSync("DELETE FROM kv WHERE key = ?", key);
  } else {
    db.runSync(
      "INSERT INTO kv (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value",
      key,
      JSON.stringify(value),
    );
  }
}

/** Existence check that never parses the value — used to drop a legacy 27 MB row unread. */
export function kvHas(key: string): boolean {
  return db.getFirstSync<{ one: number }>("SELECT 1 AS one FROM kv WHERE key = ?", key) !== null;
}

/**
 * Stage a downloaded course version: one autocommitted row per split file,
 * then flip `complete` — never inside an explicit transaction. A long async
 * transaction on the shared connection made any progress write during the
 * download fail with "cannot start a transaction within a transaction", and
 * its ROLLBACK undid part of the content while the version marker stayed
 * committed, so the next launch adopted a version with missing units (M-01).
 *
 * Other versions' rows are untouched: the running app may be reading them
 * (M-04). `complete` is set by one statement that also checks every file
 * landed, so a row lost to a concurrent rollback or a crash mid-write leaves
 * the version incomplete — never selected, and pruned at the next launch.
 */
export async function saveContentVersion(version: number, bootstrap: unknown, files: Map<string, string>): Promise<void> {
  await db.runAsync(
    "INSERT INTO content_versions (version, bootstrap, complete) VALUES (?, ?, 0) " +
      "ON CONFLICT(version) DO UPDATE SET bootstrap = excluded.bootstrap, complete = 0",
    version,
    JSON.stringify(bootstrap),
  );
  await db.runAsync("DELETE FROM content_files WHERE version = ?", version);
  for (const [file, body] of files) {
    await db.runAsync("INSERT OR REPLACE INTO content_files (version, file, body) VALUES (?, ?, ?)", version, file, body);
  }
  const marked = await db.runAsync(
    "UPDATE content_versions SET complete = 1 WHERE version = ? " +
      "AND (SELECT COUNT(*) FROM content_files WHERE version = ?) = ?",
    version,
    version,
    files.size,
  );
  if (marked.changes !== 1) throw new Error("Downloaded content was not stored completely.");
}

/**
 * The newest completely stored version newer than the shipped one whose
 * bootstrap belongs to this course. Synchronous: it decides which bootstrap
 * the app starts with, and reads small rows only.
 */
export function activeContentVersion(shippedVersion: number, courseId: string): { version: number; bootstrap: unknown } | null {
  const rows = db.getAllSync<{ version: number; bootstrap: string }>(
    "SELECT version, bootstrap FROM content_versions WHERE complete = 1 AND version > ? ORDER BY version DESC",
    shippedVersion,
  );
  for (const row of rows) {
    try {
      const bootstrap = JSON.parse(row.bootstrap) as { id?: unknown; version?: unknown } | null;
      if (bootstrap && bootstrap.id === courseId && bootstrap.version === row.version) return { version: row.version, bootstrap };
    } catch {
      // unreadable bootstrap: skip it; pruning removes it
    }
  }
  return null;
}

/** One stored content file, read off the JS thread; null when absent. */
export async function readContentFile(version: number, file: string): Promise<unknown> {
  const row = await db.getFirstAsync<{ body: string }>(
    "SELECT body FROM content_files WHERE version = ? AND file = ?",
    version,
    file,
  );
  return row ? (JSON.parse(row.body) as unknown) : null;
}

/**
 * Delete every stored version not in `keep` — superseded, incomplete, or no
 * newer than the shipped course (M-08) — and the rows of the previous kv
 * layout (`content:<v>:<file>`, `contentVersion`), which are never read.
 * Each statement autocommits; nothing here is a transaction.
 */
export async function pruneContentVersions(keep: number[]): Promise<void> {
  const others = keep.length ? `WHERE version NOT IN (${keep.map(() => "?").join(", ")})` : "";
  await db.runAsync(`DELETE FROM content_files ${others}`, ...keep);
  await db.runAsync(`DELETE FROM content_versions ${others}`, ...keep);
  await db.runAsync("DELETE FROM kv WHERE key LIKE 'content:%' OR key = 'contentVersion'");
}

function insertEvents(events: ProgressEvent[]): void {
  for (const ev of events) {
    db.runSync(
      "INSERT OR IGNORE INTO outbox (id, payload, created_at) VALUES (?, ?, ?)",
      ev.id,
      JSON.stringify(ev),
      Date.now(),
    );
  }
}

export function outboxAdd(events: ProgressEvent[]): void {
  db.withTransactionSync(() => insertEvents(events));
}

export function outboxAll(): ProgressEvent[] {
  return db
    .getAllSync<{ payload: string }>("SELECT payload FROM outbox ORDER BY created_at")
    .map((r) => JSON.parse(r.payload) as ProgressEvent);
}

export function outboxClear(ids: string[]): void {
  db.withTransactionSync(() => {
    for (const id of ids) db.runSync("DELETE FROM outbox WHERE id = ?", id);
  });
}

/** A crash must never leave acknowledged events overlaid on their new baseline. */
export function commitSync(progress: UserProgress, ids: string[]): void {
  db.withTransactionSync(() => {
    kvSet("baseline", progress);
    for (const id of ids) db.runSync("DELETE FROM outbox WHERE id = ?", id);
  });
}

export interface LocalProgressSnapshot {
  baseline: UserProgress | null;
  events: ProgressEvent[];
}

function activeProgress(): LocalProgressSnapshot {
  return { baseline: kvGet<UserProgress>("baseline"), events: outboxAll() };
}

/**
 * Switching accounts must hide the previous account's progress without losing
 * offline work. Archives contain progress only; logout removes the active tokens.
 * Guest events join the account explicitly chosen at login, never another archive.
 */
export function switchUser(nextAuth: AuthTokens | null): LocalProgressSnapshot {
  db.withTransactionSync(() => {
    const previousAuth = kvGet<AuthTokens>("auth");
    if (previousAuth?.user.id === nextAuth?.user.id) {
      kvSet("auth", nextAuth);
      return;
    }

    const guestEvents = previousAuth ? [] : outboxAll();
    if (previousAuth) kvSet(`account-progress:${previousAuth.user.id}`, activeProgress());

    const archiveKey = nextAuth ? `account-progress:${nextAuth.user.id}` : null;
    const restored = archiveKey ? kvGet<LocalProgressSnapshot>(archiveKey) : null;
    kvSet("auth", nextAuth);
    kvSet("baseline", restored?.baseline ?? null);
    db.execSync("DELETE FROM outbox");
    insertEvents([...(restored?.events ?? []), ...guestEvents]);
    if (archiveKey) kvSet(archiveKey, null);
  });
  return activeProgress();
}
