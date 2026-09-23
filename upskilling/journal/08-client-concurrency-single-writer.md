# 08: Client concurrency: single-flight, one writer, generation fences

## Date / commit(s)

- 2026-08-14 · `9c13159` "Clients: single-flight sync, frozen practice flag, virtualized course
  map".
- 2026-09-07 · `f33a670` "Prepare small production release with durable progress…" (no commit
  body). It brings in `apps/mobile/src/lib/sync-worker.ts`, `apps/web/src/lib/progress-storage.ts`
  and a rewrite of `apps/web/src/lib/progress.tsx`.

## What happened

Sync is a background loop: read the outbox, POST it, store the server's baseline, delete what was
sent. The August review found that nothing stopped two of those loops running at once. Mobile
fired sync from three triggers (launch, debounce, foreground). Two concurrent syncs caused two
problems: both hit 401 on an expired access token and double-presented the refresh token (entry
05), and whichever *response* arrived last won, so an older server snapshot could overwrite a
newer one and roll back progress already banked.

`9c13159` added a single-flight guard: `if (syncingRef.current) return`. It also fixed an account
bug. After a session expired, logging in as a *different* user pushed the previous user's unsynced
outbox into the new account. The fix: on a real account switch, clear the outbox and baseline.

Three weeks later `f33a670` replaced both fixes with better ones, because each had a hidden cost:

- **The single-flight guard dropped requests.** A sync requested while one was in flight just
  returned. Events added during that window waited for some later trigger. The new code
  *coalesces* instead: web sets `syncAgainRef` and re-runs when the current sync finishes, and
  mobile's `ProgressSyncWorker` sets `requested` and its `drain()` loop keeps going until the
  outbox is empty.
- **"Clear the outbox on account switch" was data loss.** It fixed a privacy bug by deleting the
  previous user's offline lessons. Now each account's unsynced work is *archived*, not deleted:
  mobile's `switchUser` stores it under `account-progress:<userId>` and restores it on that user's
  next login, and web scopes storage keys per account (`authScope`). The worker test "keeps each
  account's offline work separate through direct switches and logout" pins it.
- **Responses from a previous session could still land.** A sync started as user A could resolve
  after logout, or after logging in as B, and write A's baseline into B's session. Both clients
  now fence with a **generation counter**. Every login, logout or account switch increments it,
  and every async step checks `generation !== this.generation` (mobile) or `active()` (web)
  before touching state.
- **Two tabs are two JavaScript contexts sharing one `localStorage`.** The August write-up
  deferred this explicitly: *"A full fix needs `BroadcastChannel` or a storage-event lock; I
  judged that out of proportion given the grace window already prevents the user-visible harm."*
  `f33a670` then did two things. It stored **one localStorage key per event**, so two tabs
  appending at once can't overwrite each other's outbox array. And it wrapped the whole sync run
  in `navigator.locks.request("aral.sync.<scope>", { ifAvailable: true }, …)`, so only one tab
  per account syncs, and refreshes, at a time.

## The junior move

The `9c13159` versions of each fix: a boolean guard, clearing data on account switch, and "the
server's grace window covers the multi-tab case". Each fix is locally correct and closes the
reported symptom. None of them asks *what happens to the request or the data that this fix turns
away*.

## The senior move

For any concurrency fix, ask four questions:

1. **What happens to work that arrives while I'm busy?** Dropping it is rarely right. Coalesce:
   remember that more work was requested, and loop.
2. **What happens to a response that arrives after the world changed?** Fence every await with a
   generation or epoch check. The mobile worker's class comment says it in one line: *"One network
   writer, with a generation that fences off every account change."*
3. **What does my fix delete?** A fix for "data goes to the wrong place" should move data to the
   right place, not destroy it. That's the difference between `9c13159` and `f33a670`.
4. **What order do my writes happen in, if the process dies halfway?** `ProgressStorage.settle`
   is explicit: *"Persist the baseline and acknowledgments atomically BEFORE deleting events. A
   closed tab or quota error between writes must not count the batch twice."* The worst case of
   dying mid-settle is re-sending events the server will dedupe by id (entry 01), never losing
   them.

Then make it **testable as a unit**. `ProgressSyncWorker` takes its API, storage and callbacks as
injected options, so `sync-worker.test.ts` can script exact interleavings: "ignores a sync response
delivered after logout", "does not resurrect a logged-out account when refresh resolves", "rotates
an expired access token once for concurrent requests".

## Evidence

- `apps/mobile/src/lib/sync-worker.ts`: `ProgressSyncWorker` (`generation`, `running`,
  `requested`, `drain`, `push`, `adoptAuth`, `logout`).
- `apps/mobile/src/lib/sync-worker.test.ts`: the tests named above, plus "serializes overlapping
  triggers and drains every 500-event batch".
- `apps/mobile/src/lib/storage.ts`: `switchUser` (per-account archive, guest carry-over),
  `commitSync`.
- `apps/web/src/lib/progress-storage.ts`: `ProgressStorage` (the class comment *"One key per event
  prevents two tabs from overwriting each other's outbox"*, `settle`, `adoptGuest`), `authScope`.
- `apps/web/src/lib/progress.tsx`: `generationRef`, `syncingRef`, `syncAgainRef`, `active()`, the
  `navigator.locks.request` call, and the `storage` event listener.
- `git show 9c13159 -- apps/web/src/lib/progress.tsx`: the earlier guard and the outbox-clearing
  switch.

## What it cost / what would prove it wrong

**Cost.** One localStorage key per event means reading the outbox scans every key, and a heavy
offline session writes many small keys. The opus backlog's WEB-21 (move the outbox to IndexedDB)
is the next step if quota or scan cost bites. The web provider is now a dense piece of code: nested
refresh retries, a lock, a generation fence and a coalescing flag in one `useCallback`. It's
correct as far as its tests go, and hard to change safely. Mobile's worker is the cleaner shape,
and the web side hasn't been extracted to match.

**What would prove it wrong:**
- Duplicate XP or lost events after multi-tab use. That would mean the lock or per-key storage has
  a gap. `ifAvailable: true` means a second tab *skips* rather than waits. That's fine for sync,
  because the lock holder drains everything, but it's worth knowing.
- Browsers without Web Locks (`navigator.locks` undefined) take the unlocked path. The server's
  refresh grace window is then the only thing between two tabs and entry 05's regression.

**A lesson about documents.** The opus review's WEB-22 story ("Coordinate tabs with
BroadcastChannel and Web Locks") describes today's code as coordinating tabs through *"the
`storage` event, plus a generation counter and a single-flight guard"* and cites the August
session record's statement that cross-tab refresh *"was explicitly not fixed"*. But the Web Locks
call has been in `progress.tsx` since `f33a670`, two days before that review. The story is still
useful (the storage-event path for login/logout propagation and a BroadcastChannel are real
gaps), but its premise was taken from a document, not the code. Entry 15 is about that failure
mode.

## Transferable principle

Every concurrency fix turns something away: a request, a response, or data. Decide on purpose
what happens to it: coalesce the request, fence off the stale response, and move the data rather
than delete it. Order your persistence writes so a crash at any point re-does work instead of
losing it.

## Interview angle

"Our first fix for overlapping syncs was a boolean guard, and our first fix for cross-account
leakage deleted the previous user's offline events. Both closed the bug and both had a hidden
cost: dropped requests and data loss. The second iteration coalesced requests, fenced every await
with a generation counter so a stale response can't touch a new session, archived each account's
outbox instead of deleting it, and used Web Locks across tabs." Interviewers love "what does
your fix turn away?" Say it before they ask.
