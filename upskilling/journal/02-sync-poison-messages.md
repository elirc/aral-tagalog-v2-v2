# 02: One bad event must not block a batch: `/sync` and poison messages

## Date / commit(s)

- 2026-07-09 · `bffcb13`: `/sync` validates the whole batch with one Zod schema. One invalid
  event means a 400 for all of them.
- 2026-07-17 · `d68b752`: per-event validation with a `rejected` list.
- 2026-08-14 · `d1f8cf2`: the timestamp poison-pill. `occurredAt` becomes
  `z.number().int().min(0).max(Number.MAX_SAFE_INTEGER)`.

## What happened

Clients hold events in an outbox and delete them only after `/sync` returns 200. In the first
build, `/sync` parsed the body as `z.array(eventSchema).max(500)`, so a single malformed event
failed the whole batch with a 400. The client kept the batch and retried it later, forever. One
bad event (a bug in an old client build, a hand-edited localStorage entry) permanently stopped
that user's progress from syncing. It happened silently, because the clients swallowed sync
errors.

`d68b752` changed the contract: the batch is `z.array(z.unknown())`, each item is parsed on its
own, valid events are inserted, and invalid ones come back in `rejected`. The comment in
`apps/api/src/routes/sync.ts` states the rule: *a 200 means every sent event is resolved*, so the
client can drop the whole batch either way.

A month later the same failure came back through a different door. `occurredAt` was a bare
`z.number()`, which accepts `1.5`, `-1` and `1e30`. The column is a Postgres `bigint`. Zod said
yes, Postgres said no, and since the batch is inserted in one statement, the insert error became
a 500 for the whole request. That's the same wedge, this time caused by the gap between what the
validator accepted and what storage accepted. `d1f8cf2` tightened the schema to exactly what the
column can store.

## The junior move

Either of two reasonable-looking ones:

1. **Keep whole-batch validation.** "Garbage in should be loud. A 400 tells the client something
   is wrong." True for an interactive form. Wrong for a background queue that retries the same
   payload without a human in the loop.
2. **Validate per event, and trust that "passes the schema" means "safe to insert".** That's the
   state after `d68b752`. The schema looks strict: UUID ids, bounded integers for XP and counts.
   The timestamp was simply the one field nobody thought of as dangerous.

## The senior move

Two separate ideas, and it's worth keeping them apart.

**Idea 1: in an at-least-once queue, every message has to reach a terminal state.** The
classic name is *poison message*. A queue consumer that can't process an item, and never gives up
on it, blocks everything behind it. The fix is to make "rejected" a terminal outcome the producer
can act on. Here the server answers `{ accepted, rejected, progress }`. The client settles the
batch (`ProgressStorage.settle` on web, `commitSync` on mobile) and surfaces the rejected count
(`rejectedCount` in the web provider) instead of retrying. That's a dead-letter policy in
miniature: the bad event is dropped, and the fact that it was dropped is visible.

**Idea 2: validation has to be at least as strict as every layer below it.** If the validator
accepts values the storage layer refuses, then "valid" is a lie and the storage error comes back
at the worst granularity: the whole statement. The fix in `d1f8cf2` wasn't a try/catch around the
insert. It moved the storage constraint up into the schema (`timestampSchema`), with a comment
explaining why a bare `z.number()` is dangerous. The regression test sweeps `1.5`, `-1`,
`MAX_SAFE_INTEGER + 2`, `Infinity` and `NaN`, and asserts that a *healthy sibling event still
lands*. That last assertion is the property that matters, not the rejection itself.

What this commits the project to: **a rejected event is lost.** That's the right trade against a
permanently wedged account, but it's a real loss, and it shows up in one uncomfortable case,
version skew. If a newer client ever sends an event type an older server doesn't know (the way
`tier_started` was added in `22e4e1f`), that server rejects it, the client drops it, and the
learner's placement is gone. Today that's avoided by deploying the server before the clients.
Nothing in code enforces it.

## Evidence

- `apps/api/src/routes/sync.ts`: `syncSchema` (`z.array(z.unknown()).max(500)`), the doc comment
  on `syncRoutes` about poison messages.
- `apps/api/src/sync-validation.ts`: `timestampSchema` and its comment, `eventSchema`,
  `sanitizeEvents` (including the length cap on echoed ids, so an attacker can't make the server
  reflect a huge string).
- `apps/api/src/sync-validation.test.ts`: "rejects an occurredAt Postgres could not store,
  instead of poisoning the batch".
- `packages/db/src/schema.ts`: `occurredAt: bigint("occurred_at", { mode: "number" })`.
- `apps/web/src/lib/progress.tsx`: the `do … while` batch loop, `storage.settle(...)`,
  `setRejectedCount`.
- `scripts/smoke.mjs`: the live poison-batch check (a fractional timestamp beside a healthy event,
  expecting 200 with `accepted: 1`).
- `docs/adr-reverse-engineered.md`, ADR-008: describes the *old* all-or-nothing behaviour. It was
  committed in `d68b752`, the same commit that removed that behaviour, so it was a record of the
  audited tree from day one, not of the code beside it. Read ADRs with their date in mind.

## What it cost / what would prove it wrong

**Cost.** More client logic (settle the batch, count rejections), a response shape clients depend
on, and silent data loss for anything the server refuses. Also a subtler one: `accepted` counts
events that passed validation, including replays the insert ignored, so it overstates. ADR-008
noted this.

**What would prove it wrong:**
- Non-zero `rejected` counts from legitimate, current clients. That would mean the schema is
  rejecting real data, and the loss is no longer limited to garbage. Nothing logs or aggregates
  rejections server-side today, so you couldn't see this yet. That's the gap to close first.
- A batch-level 500 from any other storage constraint. The pattern says the validator must mirror
  every column constraint. `jsonb` payload size and `lessonId` length are bounded; anything added
  later has to be too.

## Transferable principle

In any retrying queue, every message needs a terminal outcome, and "invalid" has to be one of
them. Then make sure your validator's idea of "valid" is at least as strict as your database's.
Otherwise the database does the rejecting, all at once, as a 500.

## Interview angle

Tell it as a two-part story: "We fixed the poison-message problem by moving to per-event
rejection. Then a month later it came back, because Zod accepted `1.5` for a `bigint` column and
the single-statement insert turned one bad value into a 500 for the whole batch." Interviewers
listen for whether you understood *why* the second bug was the same bug. Finish with the
trade-off: rejected events are dropped, so the next thing you'd add is server-side counting of
rejections, to catch a schema that's too strict before users lose data.
