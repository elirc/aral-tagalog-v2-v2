# Senior judgment rubric

Fifteen questions a senior engineer keeps asking, each tied to the journal entries where this
repository answered it well, answered it badly, or both. Use them in three ways:

- **On your own PR:** answer each question that applies in the PR description. Most PRs touch three
  or four.
- **In review:** pick the two that the change most obviously raises and ask them out loud.
- **For self-assessment:** for each question, check whether you ask it *before* shipping (rung
  3–4), only after a bug (rung 2), or not yet (rung 1). The ladder is in the
  [README](../README.md#the-junior-to-senior-ladder).

Each question lists what a rung-2 answer and a rung-4 answer sound like. The difference is
usually whether the answer becomes a *mechanism* (a test, a budget, a comment, a validator, a
state in a type) or stays an *intention*.

---

### 1. What does this commit us to?

Every design choice removes options. Name what this one removes and who pays later.

- *Rung 2:* "This is the cleanest design."
- *Rung 4:* "This makes every read a replay; we'll need a snapshot table when a user has tens of
  thousands of events, and here's the metric that tells us when."
- **Repo:** 01 (event sourcing and replay cost), 07 (policy in the fold is retroactive), 10 (the
  quest pool can't change without rewriting history), 12 (forks you now maintain).

### 2. What happens on retry, duplicate, reorder, or partial failure?

- *Rung 2:* handles the error path it was shown.
- *Rung 4:* every message has a terminal state; ids make retries idempotent; writes are ordered so
  a crash re-does work instead of losing it.
- **Repo:** 01 (UUID idempotency, order-independent fold), 02 (poison messages), 08 (`settle`
  ordering, generation fences), 09 (jobs that died without reporting).

### 3. Who controls this input, and does it pick its own policy?

- *Rung 2:* validates the shape of client input.
- *Rung 4:* never lets a client-supplied field decide which rule applies to that client, and
  derives the distinction from trusted state.
- **Repo:** 07 (the `practice` flag), 10 (no claim event), 02 (XP clamped to authored values).

### 4. Is "valid" at this layer at least as strict as every layer below it?

- *Rung 2:* adds a schema.
- *Rung 4:* checks the schema against the column types and runtime APIs underneath, and tests the
  edges those layers reject.
- **Repo:** 02 (`z.number()` vs `bigint`), 03 (a string vs `Intl`'s idea of a timezone), 04 (the
  validator's tokens vs the grader's).

### 5. If this goes wrong, should it fail open or fail closed?

- *Rung 2:* picks whichever is easier.
- *Rung 4:* fails closed on permission (unlocks, auth), fails open to a least-surprise default on
  availability (can the user see their own data), and makes the fallback observable.
- **Repo:** 03 (UTC fallback vs unknown-tier-locked), 11 (unknown tiers locked), 09 (approval must
  fail closed).

### 6. What does "empty" mean here?

- *Rung 2:* doesn't think about it until a bug.
- *Rung 4:* decides explicitly whether an empty set passes (`every`) or fails, and writes the
  decision in a comment or a test.
- **Repo:** 09 (`[].every()` approving unjudged edits; `allUnitsCompleted` vs `isTierUnlocked`).

### 7. What does my fix turn away?

- *Rung 2:* closes the reported symptom.
- *Rung 4:* says what happens to the request, response or data the fix rejects, and makes sure a
  privacy fix doesn't become a data-loss bug.
- **Repo:** 05 (reuse detection turning away benign races), 08 (single-flight dropping requests;
  clearing the outbox on account switch).

### 8. What changes when the data grows 10×, or 50×?

- *Rung 2:* checks performance at today's size.
- *Rung 4:* re-derives every threshold and assumption set against the old size, including the
  ones whose tests still pass.
- **Repo:** 11 (tier gate at 3,597 lessons), 13 (volume vs teaching surface), 14 (27 MB of route
  JS), 16 (27 MB mobile module).

### 9. Is the "revisit when…" trigger executable?

- *Rung 2:* writes "re-check if X grows" in a doc.
- *Rung 4:* turns it into a budget, test, or compiler rule close to today's value, with a comment
  naming the regression it exists to catch.
- **Repo:** 14 (the 640 KB budget after the August note failed), 06 (`PRACTICE_XP <
  DEFAULT_LESSON_XP` as a test), 11 (a compiler check the tier gate still lacks).

### 10. What did I measure, and what did I infer?

- *Rung 2:* "it's faster now."
- *Rung 4:* reports the exact scope of each number (uncompressed bytes, not load time; bundle size,
  not device timing) and names the measurement still owed.
- **Repo:** 14 (`PERFORMANCE.md`'s caveats), 16 (Hermes size unchanged, startup inferred), 13
  (exercise count vs distinct words).

### 11. Have I tried to disprove my most alarming claim?

- *Rung 2:* escalates what the first command shows.
- *Rung 4:* writes down the observation that would make a severe finding false, and checks the
  thing itself rather than a tool's or document's summary of it.
- **Repo:** 15 (`git status` on the wrong branch), 08 (WEB-22's premise from a stale document),
  17 (verifiers with a mandate to refute).

### 12. When I'm wrong, where does the correction go?

- *Rung 2:* silently fixes the text.
- *Rung 4:* corrects in place, marks it, explains the failure mode, and turns it into the real
  finding.
- **Repo:** 15 (the marked corrections, and the one report that wasn't marked), 05 ("regression I
  introduced"), 09 (**⚠ REVIEW** sections).

### 13. What was not verified, and is that written down where the next person will see it?

- *Rung 2:* PR says "tested".
- *Rung 4:* lists what wasn't verified and why, and follows up until the flag is closed.
- **Repo:** 10 (`22e4e1f` "Not verified by a build"), 05 (the post-grace path flagged, then covered
  by `auth.integration.test.ts`), 16 ("a device timing was not possible"), 09.

### 14. Where does this rule live, and does every consumer run the same copy?

- *Rung 2:* puts the rule where the bug was reported.
- *Rung 4:* puts it in the one place every consumer shares, and makes checks import the runtime's
  own functions instead of re-deriving them.
- **Repo:** 01 and 07 (`reduceEvents` in core), 04 (`canSpell` calls `normalizeAnswer`), 16
  (`CourseContentLoader` with an injected reader).

### 15. Who owns this now, and how will we know when to stop owning it?

- *Rung 2:* makes the audit green.
- *Rung 4:* documents provenance and an exit condition, and notices what the fix hides from the
  tools that found the problem.
- **Repo:** 12 (vendored forks renamed out of the scanner's view), 06 (a permanently red test is a
  broken alarm).

---

## Quick self-score

For a change you made recently, score each applicable question 0–2:
0 = didn't consider it, 1 = considered it in your head, 2 = left a mechanism or written record.
Divide by the maximum possible. Below 40% you're mostly at rung 1–2 for this kind of work. Above
75% your reviewers will start asking *you* these questions. Re-score in a month on a different kind
of change: judgment is uneven across domains, and the gaps are where to practise.
