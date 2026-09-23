/**
 * Test double for expo-sqlite over Node's built-in SQLite engine. Only the
 * binding is adapted: SQL, constraints and transactions run against a real
 * database, with expo-sqlite 15.2's semantics where they matter —
 *  - sync and async calls share ONE connection (so an async BEGIN and a sync
 *    BEGIN nest and fail, exactly as on device);
 *  - `withTransactionSync`/`withTransactionAsync` are BEGIN/COMMIT/ROLLBACK on
 *    that connection (SQLiteDatabase.js 92-102, 214-224);
 *  - `getFirst*` resolves to null (not undefined) when there is no row.
 * Every async statement first yields to the event loop and calls
 * `hooks.beforeAsync`, so a test can run JS-thread work *between* two native
 * async statements — the interleaving a real device produces.
 * Usage: `vi.mock("expo-sqlite", () => import("./testing/expo-sqlite-node"))`.
 */
import { createRequire } from "node:module";

type Param = string | number | null;
const { DatabaseSync } = createRequire(import.meta.url)("node:sqlite") as typeof import("node:sqlite");

export const connection = new DatabaseSync(":memory:");
export const hooks: { beforeAsync: ((sql: string) => void) | null } = { beforeAsync: null };
/** Every SQL string executed, sync or async, in order — for "never issues BEGIN" checks. */
export const statements: string[] = [];

async function yieldThenRun<T>(sql: string, run: () => T): Promise<T> {
  await new Promise<void>((resolve) => setImmediate(resolve));
  hooks.beforeAsync?.(sql);
  statements.push(sql);
  return run();
}

function execute(sql: string) {
  statements.push(sql);
  connection.exec(sql);
}

export const database = {
  execSync: (sql: string) => execute(sql),
  runSync: (sql: string, ...params: Param[]) => { statements.push(sql); return connection.prepare(sql).run(...params); },
  getFirstSync: (sql: string, ...params: Param[]) => { statements.push(sql); return connection.prepare(sql).get(...params) ?? null; },
  getAllSync: (sql: string, ...params: Param[]) => { statements.push(sql); return connection.prepare(sql).all(...params); },
  withTransactionSync(task: () => void) {
    try {
      database.execSync("BEGIN");
      task();
      database.execSync("COMMIT");
    } catch (error) {
      database.execSync("ROLLBACK");
      throw error;
    }
  },
  execAsync: (sql: string) => yieldThenRun(sql, () => connection.exec(sql)),
  runAsync: (sql: string, ...params: Param[]) => yieldThenRun(sql, () => connection.prepare(sql).run(...params)),
  getFirstAsync: (sql: string, ...params: Param[]) => yieldThenRun(sql, () => connection.prepare(sql).get(...params) ?? null),
  getAllAsync: (sql: string, ...params: Param[]) => yieldThenRun(sql, () => connection.prepare(sql).all(...params)),
  async withTransactionAsync(task: () => Promise<void>) {
    try {
      await database.execAsync("BEGIN");
      await task();
      await database.execAsync("COMMIT");
    } catch (error) {
      await database.execAsync("ROLLBACK");
      throw error;
    }
  },
};

export const openDatabaseSync = () => database;
