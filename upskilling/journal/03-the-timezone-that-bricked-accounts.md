# 03: The timezone string that bricked accounts

## Date / commit(s)

2026-07-22 · `89b1d26` (core: `isValidTimeZone`, UTC fallback in `localDayKey`) and `15ed5f0`
(API: `tzSchema` on register and `PATCH /me`). Both came out of the July 2026 audit recorded in
`docs/TESTING.md`.

## What happened

Streaks and daily XP are bucketed by the learner's *local* calendar day (GAM-02), so each user
row stores an IANA timezone string, and every progress derivation calls
`Intl.DateTimeFormat(..., { timeZone })`. The API accepted any string as `tz`. `Intl` throws a
`RangeError` on an unknown zone. Because progress is derived on every `/me` and every `/sync`
(entry 01), a user with a bad `tz` got a 500 on both, on every request, forever. The account
wasn't corrupted in the sense of losing data. Every event was intact. It was just impossible to
*read*. From the user's side that's the same as losing it.

The fix came in two places on the same day:

1. **Validate on write.** `tzSchema = z.string().max(64).refine(isValidTimeZone, ...)` on
   `POST /auth/register` and `PATCH /me`.
2. **Degrade on read.** `localDayKey` tries the stored zone and, if `Intl` throws, formats in
   `"UTC"` instead. The comment reads: *"A bad stored timezone must not make progress underivable
   … UTC beats a crash."*

## The junior move

Add validation to the endpoint and call it done. It's the obvious root cause: bad data got in,
so stop bad data getting in. Tests pass, the PR is small, and it's correct as far as it goes.

What it misses:
- **Rows already in the database.** Validation on write does nothing for accounts that were
  bricked before the fix. You'd need a data migration, which means finding the bad rows,
  choosing a replacement zone, and running it in every environment.
- **Other ways in.** Any future write path (an admin tool, an import, a direct SQL fix, a
  different runtime whose ICU data knows a zone this one doesn't) can put an invalid string back.
- **What the failure costs.** The failure mode is *every read for this user, forever*.
  Something that total deserves a second line of defence even if you're confident in the first.

## The senior move

Validate on write *and* make the read path survive what validation was supposed to prevent.
This is defence in depth sized to the blast radius: the read path is shared by every endpoint
that shows progress, so a single bad value there has unbounded reach.

The fallback also does the migration's job for free. An account stored with a junk zone before
`15ed5f0` becomes readable again the moment the new core ships, with no script to write, test or
forget.

The important judgment call is *which way* to degrade. For timezone bucketing, falling back to
UTC is **fail-open**: the user gets their progress with day boundaries that may be a few hours off.
That's the right call for availability-type data. Compare the other fallbacks in this repo that
fail **closed**:
- `isTierUnlocked` treats an unknown tier id as locked ("unknown = locked").
- `isLessonUnlocked` returns `false` for an unknown lesson id.
- `ProgressStorage.readAuth` returns `null` for a malformed stored session.

The rule: when a bad value affects *what someone may do* (permissions, unlocks, auth), fail
closed. When it affects *whether they can see their own data at all*, fail open to the least
surprising default and keep the data intact.

What this commits the project to: a silently wrong day boundary for anyone whose zone falls back.
Nothing logs it. A learner in Manila with a junk stored zone would see their streak roll at 08:00
local instead of midnight, and nobody would know why.

## Evidence

- `packages/core/src/streak.ts`: `isValidTimeZone`, `localDayKey` (the inner `format` and the
  `try … catch` that falls back to `"UTC"`).
- `apps/api/src/routes/auth.ts`: `tzSchema`, with its comment ("an unvalidated zone would 500
  that user's /me and /sync forever"), used in `credentialsSchema`.
- `apps/api/src/routes/me.ts`: the `PATCH /me` body uses `tzSchema.optional()`.
- `packages/core/src/streak.test.ts`: "validates IANA timezones", "falls back to UTC day keys for
  an invalid stored timezone instead of throwing".
- `apps/api/src/routes/auth.test.ts`: the `tzSchema` cases. `docs/TESTING.md` labels them
  "Regression for the tz-500 bug".
- `apps/web/src/lib/progress.tsx` and `apps/mobile/src/lib/sync-worker.ts`: both push the device
  zone with `updateMe` whenever it differs from the stored one.

## What it cost / what would prove it wrong

**Cost.** Two code paths to maintain for one concern, and a fallback that hides the condition it
recovers from. That's the general price of fail-open.

**What would prove it wrong:**
- Learners reporting streaks that reset at odd hours. That would mean the fallback is being hit,
  and hitting it silently is now a user-visible bug. A one-line warning log in the `catch` would
  make it measurable. It isn't there.
- **A client asymmetry noticed while writing this entry (not an observed incident).** Mobile's
  `ProgressSyncWorker.push` treats a failed `updateMe` as best effort: a non-401 error is swallowed
  and the sync continues. The web provider's `syncNow` calls `updateMe` through the same
  `request` helper as `/sync`, so a 400 from `tzSchema` throws, sets `syncStatus` to `"error"`,
  and stops that sync before any events are sent. It would happen again on every retry. If a
  browser ever reports a zone name the server's ICU data rejects, that browser would stop syncing.
  It's unlikely with current runtimes, but it's exactly the class of bug this entry is about:
  write-side validation that the other side can't satisfy. The fix is to copy mobile's behaviour.

## Transferable principle

When one bad value can break every read for a user, validate it on write *and* make the read path
survive it. Degrade toward "you can see your data, slightly wrong" for availability, and toward
"you can't do this" for permission.

## Interview angle

"An unvalidated timezone string made `Intl` throw inside our progress reducer, which runs on every
read, so affected users got a permanent 500. We validated on write, but the part I'd highlight is
the read-side UTC fallback: it un-bricked accounts that were already corrupted without a data
migration, and it protects us from any future write path we don't control." Then show you know
the cost: "the fallback is silent, so the next step is a log line to measure how often it fires."
