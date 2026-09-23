# 04: A validator's first false positive

## Date / commit(s)

2026-07-22 · `89b1d26` "Core: mistakes-review engine, practice-XP policy, tz hardening; content:
semantic validation". Extended in `d1f8cf2` (duplicate unit ids) and `22e4e1f` (`arrange`,
`dialogue`, tier contiguity).

## What happened

Course content is YAML, checked by a Zod schema at compile time. The schema catches shape errors
(missing fields, wrong types) but not *meaning*. An exercise can be perfectly well formed and
still impossible to finish. The worst case is a tap-to-build exercise whose word bank can't spell
any accepted answer. The learner taps, gets it "wrong", loses a heart, and has no way through.

`89b1d26` added `packages/content/src/validate.ts`: semantic checks the compiler runs over every
exercise, refusing to publish if any fail. The central one is `canSpell`: can these chips, each
used at most once, produce the normalized answer or any `accept` alternative?

The first version matched word by word, and on its first run over the real course it failed a
real, solvable exercise. With the `hyphens` grading flag, the chip `"Araw-araw"` normalizes to
`"araw araw"`, which is *two* tokens. The naive matcher compared one chip to one answer token,
found no chip equal to `"araw"`, and reported the exercise as unwinnable. The fix is the current
design. Each chip becomes its own *list* of normalized tokens, and `canSpell` covers the answer
sequence with backtracking. The false positive became a named regression test.

## The junior move

Write the validator by tokenizing the answer on spaces, lowercasing, and checking that every
token has a chip. It's simple, it's fast, and it passes the unit tests you wrote for it, because
you wrote the tests from the same mental model as the code.

When it flags a real exercise, the tempting responses are (a) edit the content so the validator
is happy, or (b) add an `ignoreValidation: true` escape hatch. Both teach the team that the
validator is noise.

## The senior move

Three decisions, each worth copying.

**1. Validate in the grader's terms, not your own.** `canSpell` doesn't reimplement
normalization. It calls `normalizeAnswer` from `@aral/core`, the same function the lesson player
grades with, passing the exercise's own `grading` flags. The false positive happened because the
validator's idea of a "token" differed from the grader's. The fix was to stop having two ideas. A
check that disagrees with the runtime it's guarding produces false positives *and* false
negatives. The second kind is worse, because nobody sees it.

**2. Run the new check against the real corpus before trusting it.** The bug was found because
the validator ran over the whole course on its first day, not only over hand-made fixtures. For a
content pipeline, the existing content is your best test suite: it contains cases you'd never
think to write.

**3. Treat a false positive in a build-blocking check as a bug in the check.** The content was
right and the validator was wrong, so the validator changed and the case became a test ("handles a
chip that normalizes to multiple tokens under the hyphens flag"). Build-blocking checks survive
only while people trust them. One unaddressed false positive and someone adds a bypass flag.

What this commits the project to: every new exercise type has to be taught to the validator.
When `arrange` and `dialogue` arrived in `22e4e1f`, they came with their own rules. `arrange`
reuses `canSpell` and also rejects tokens that are already in answer order and spare tokens.
`dialogue` rejects a blank count that doesn't match the `___` markers, which would otherwise
silently shift every later answer onto the wrong blank.

The validator later earned its place in a way nobody planned. During the August content pass
(entry 09), a reviewer's "proposed edit" contained prose instructions instead of YAML, a script
pasted it in, and the build failed immediately. The validator was the only mechanical backstop in
a pipeline whose human-equivalent review had partly failed.

## Evidence

- `packages/content/src/validate.ts`: `canSpell` (the `cover` recursion and `used` array),
  `validateExercise` (cases `translate_taps`/`listen`, `arrange`, `dialogue`, `choice`),
  `validateTiers`, `validateCourse`.
- `packages/content/src/validate.test.ts`: "handles a chip that normalizes to multiple tokens
  under the hyphens flag", "counts a hyphenated chip as the words it normalizes to".
- `packages/content/src/compile.ts`: calls `validateCourse` and prints `✗ content validation
  failed` before refusing to emit a bundle.
- `packages/core/src/grading.ts`: `normalizeAnswer`, shared by grader and validator.
- `docs/TESTING.md`: the `validate.test.ts` table, which records the false-positive history.

## What it cost / what would prove it wrong

**Cost.** Backtracking is exponential in the worst case. That's fine for word banks of a dozen
chips, and something to watch if chip counts grow. Every exercise type now has two
implementations of its rules that must agree: one in the player, one in the validator. They share
`normalizeAnswer` but not the whole grading path.

**What would prove it wrong:**
- A learner report of an exercise they couldn't finish, on content that compiled clean. That
  would mean the validator's model and the player's still differ somewhere, perhaps in how
  `accept` alternatives interact with the flags or in the `ng`/`nang` folding. The strongest
  version of this check would drive the *actual grader* with every permutation the bank allows
  for small banks, rather than a parallel matcher.
- Content authors routinely hitting validator errors they believe are wrong. That's the moment
  trust erodes. Count them.

Also know what the validator *can't* do: it proves an exercise is solvable, not that it teaches
correct Tagalog. Entries 09 and 13 are about that gap.

## Transferable principle

A check that guards a runtime must reason in that runtime's terms, so import its functions
rather than re-deriving them. Run a new check over the real data before trusting it, and when it
fires on something correct, fix the check and keep the case as a test.

## Interview angle

"I'd describe our content compiler as a type checker for pedagogy. It refuses to publish an
exercise the learner can't win. Its first run flagged a correct exercise, because the validator
tokenized differently from the grader when a hyphenated chip expanded into two words. We fixed
it by making the validator call the grader's own normalization and match chips as token
sequences with backtracking, and we kept that case as a regression test." Good follow-up: "How
do you keep a build-blocking check trusted?" Answer: treat false positives as bugs in the check,
and don't add bypass flags.
