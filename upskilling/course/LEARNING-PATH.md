# Aral upskilling course: reading and practice path

Your central question: **how does progress recorded offline on a phone merge
into a server account without losing or double-counting anything — and how
do you prove it?**

This course is the hands-on layer over material the repo already has, and it
deliberately does not repeat it:

- [`docs/upskill/`](../../docs/upskill/README.md) — the topic curriculum
  (cartography, stack, architecture, quality). Use it to learn *what* the
  pieces are.
- [`../README.md`](../README.md) — the journal: seventeen real decisions
  replayed at the junior/senior fork, with the
  [rubric](../rubric/senior-judgment-rubric.md) and
  [one exercise per entry](../exercises/README.md). Use it to learn *why*
  the pieces are shaped this way.
- **This folder** — one promise traced through the live code
  ([CODE-TOUR.md](CODE-TOUR.md)), tiered break/extend/boundary exercises
  ([EXERCISES.md](EXERCISES.md)), and a
  [worked example](worked-examples/duplicate-event-id.md) with real captured
  output. Use it to build the habit: predict, run, compare, report honestly.

It pairs with the three-rebuild course (GitJira, Stockade, Relay) in the
astrafinalorganize workspace — same discipline, and the identity/idempotency
theme in Tier 3 here is that course's through-line pointed at offline sync.

## Suggested sequence, at your own pace

1. **See it run without a database.** `pnpm install`, `pnpm content:build`,
   then the three unit suites in [EXERCISES.md](EXERCISES.md)'s baseline
   block. Read the repo [README](../../README.md) and
   [`docs/TESTING.md`](../../docs/TESTING.md) — this repo documents what
   every test guards, which most repos don't; notice how that changes how
   safely you can break things.
2. **Get the map.** The
   [fast track](../../docs/upskill/00-fast-track.md) in the curriculum, plus
   journal entry
   [01 (progress as an event log)](../journal/01-event-sourced-progress-as-the-spine.md)
   — the decision everything in this course sits on.
3. **Trace the promise.** [CODE-TOUR.md](CODE-TOUR.md) end to end with the
   files open, answering its predict-prompts in writing before reading past
   them. Then write the half-page tour of a second promise yourself
   (exercise 1.6) before reading anything else.
4. **Break it on purpose.** Exercises Tier 1, in order. Do 1.3 yourself
   first, then compare your run against the
   [worked example](worked-examples/duplicate-event-id.md) — the model run
   calibrates how you observe and report, not the prediction itself.
   Journal entries
   [02](../journal/02-sync-poison-messages.md),
   [07](../journal/07-closing-the-xp-farming-exploit-in-the-reducer.md) and
   [08](../journal/08-client-concurrency-single-writer.md) are the decision
   record behind what you just watched fail.
5. **Extend inside the boundaries.** One or two Tier 2 exercises, failing
   test first. The matching journal exercises (per entry) are good warm-ups:
   they ask for the design critique before you commit to code.
6. **Move a boundary.** One Tier 3 exercise: design note first, reviewed
   against the [rubric](../rubric/senior-judgment-rubric.md), then build.
   Entry [17 (adversarial two-model review)](../journal/17-adversarial-two-model-review.md)
   is the review protocol worth copying if you use agents.

## Journal artifacts to keep

Keep these in your own learning journal; they are the evidence you learned
something, and the format matters as much as the content:

- Your written predictions from the code tour, kept even where they were
  wrong — especially where they were wrong.
- One break-and-observe report per Tier 1 exercise in the worked example's
  format: predict, one-line diff, real trimmed output, which layer spoke,
  restore confirmed.
- Your second-promise code tour (exercise 1.6), with file:line anchors you
  verified.
- One Tier 3 design note with two alternatives and the evidence that would
  change your mind.
- A short table of this system's identities and their lifetimes (event UUID,
  refresh-token family, content version, sync generation) and what each one
  makes safe to repeat.

## Honesty rules this course follows

Carried from the journal's ground rules, and expected of your artifacts too:

- Every quoted command result comes from a run that actually happened;
  environment caveats (like the Node 22-vs-24 note in the baseline) are
  stated, not hidden.
- Proposed work is labeled exercise, never described as an existing feature.
- Evidence is stated at its strength: a green suite pins what its assertions
  check — nothing more.
