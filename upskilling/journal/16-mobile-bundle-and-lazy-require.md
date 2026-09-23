# 16: Mobile's 27 MB module, lazy `require` maps, and what Hermes does

## Date / commit(s)

- 2026-09-11 15:08 · `4bab7fe` "Mobile: cheaper startup, async bundle writes, indexed lesson
  lookup, system dark mode". Its message ends: *"The shipped bundle is still embedded whole;
  splitting it into per-tier files is the documented follow-up."*
- 2026-09-11 15:25 · `3f4192e` "Mobile: stop parsing the whole course at launch; share the
  split-content loader".
- Prompted by `opusreport/ENGINEERING-REPORT.md` §7.2 (2026-09-09), rated *high*.

## What happened

The web app had been split per unit (entry 14). Mobile hadn't. The review listed four problems
in `apps/mobile/src/lib/content.ts`:

- `require("@aral/content/bundle")` embedded the full **26.8 MB** compiled course as one JSON
  module, evaluated at startup on the JS thread: 2,850 units and 102,550 exercises built as
  objects before the first screen.
- A downloaded content update was stored as *one* SQLite `TEXT` row and written with the
  synchronous `db.runSync`, a main-thread stall of seconds.
- The update path downloaded all 26.8 MB in one request.
- `findLesson` scanned every unit and lesson on every call.

`4bab7fe` fixed what could be fixed without changing the architecture: store the downloaded
bundle's version beside it and only parse the row when it's actually newer, write with
`runAsync`, validate the download before adopting it, and build an id-to-position map for
`findLesson`. It also fixed §7.5: `app.json` had `"userInterfaceStyle": "light"`, which pinned iOS
to light mode, so the system-following branch of the theme was dead code. It's now
`"automatic"`.

`3f4192e`, seventeen minutes later, changed the architecture:
- The compiler also emits `dist/web/native.js`, a generated CommonJS map with one entry per split
  file: `"unit-<hash>.json": () => require("./unit-<hash>.json")`. The files are the same hashed
  files the web app fetches.
- `CourseContentLoader` and `splitCourseBundle` moved into `packages/core`, with an **injected
  reader**: web passes `fetch`, shipped mobile content passes the `require` map, and downloaded
  mobile content passes a SQLite row lookup. One implementation, one test suite.
- At launch, mobile reads only the ~3 KB bootstrap. The index loads when the course map renders,
  and a unit's exercises when a lesson opens.
- A downloaded update is split on the device into the same file shapes and written one row per
  file (`content:<version>:<file>`) in one async transaction, then used from the next launch.
  Legacy single-row bundles are deleted *without being parsed* (`kvHas` checks existence only).

Then the measurement, which surprised people: `expo export --platform android` produced a
**26.7 MB Hermes bytecode file, the same size as before.** Module count went from about 1,000 to
3,919.

## The junior move

"Split the JSON into files and the app gets smaller." Ship it, and claim a smaller install and
faster startup in the PR description. Or, seeing the export size unchanged, conclude the refactor
did nothing and revert it.

Both come from a wrong model of the runtime. Splitting doesn't reduce install size here, and
unchanged install size doesn't mean nothing improved.

## The senior move

**Know what your runtime actually does with the thing you're changing.** As `docs/PERFORMANCE.md`
puts it, Hermes compiles the JSON into bytecode either way, so the shipped bytes are the same.
What changes is *when the work happens*: *"Hermes memory-maps the bytecode and runs a module's
factory only on first `require`, so launch no longer builds the 27 MB object graph."* The cost
moved from "every launch, before the first screen" to "when a lesson in that unit opens, once."
The goal was never install size. It was cold-start work on low-end phones.

**Claim only what you measured.** The same document says: *"A device timing was not possible in
this pass; check cold start and first-lesson open on a low-end phone during release testing."*
The export size was measured. The startup improvement is inferred from how Hermes evaluates
modules. The write-up keeps those two things separate, and so should you, in PR descriptions and
in interviews.

**Share the mechanism, inject the platform.** Moving the loader into core with a
`ContentReader = (file) => Promise<unknown>` parameter means web and mobile can't drift in how
they coalesce requests, retry failures, validate the index against the bootstrap, or assemble
review sessions. `content-split.test.ts` proves that the on-device split produces files the
shared loader accepts. That's the contract a downloaded mobile update depends on.

**Stage the change.** `4bab7fe` was a safe, incremental improvement with a clear "not done yet"
line. `3f4192e` was the structural change. Landing the safe part first means that if the
structural change had to be reverted, the synchronous write and the linear scan would still be
fixed.

## Evidence

- `apps/mobile/src/lib/content.ts`: `shipped` (`require("@aral/content/native")`),
  `downloadedLoader`, `shippedLoader`, the `kvHas("bundle")` cleanup, `refreshBundleIfNewer`,
  `useCourseIndex`.
- `packages/content/src/compile.ts`: writes `native.js` (`() => require(...)` per file).
- `packages/core/src/content-loader.ts`: `ContentReader`, `CourseContentLoader`.
- `packages/core/src/content-split.ts`: `splitCourseBundle`, `sequentialContentNamer`.
  `content-split.test.ts`, `content-loader.test.ts`.
- `apps/mobile/src/lib/storage.ts`: `saveContentVersion`.
- `apps/mobile/app.json`: `"userInterfaceStyle": "automatic"`.
- `docs/PERFORMANCE.md` "Native behavior"; `opusreport/ENGINEERING-REPORT.md` §7.2, §7.5.

## What it cost / what would prove it wrong

**Cost.**
- **Install size is unchanged** at ~27 MB of content bytecode. If download size matters for your
  market, this refactor didn't help, and the real fix is shipping less content (entry 13) or
  per-tier bundles downloaded on demand.
- **The update path is still whole-course.** `refreshBundleIfNewer` still downloads the entire
  compiled bundle and splits it on the device. The review's "downloads all 26.8 MB in one request"
  is still true. Only what happens *after* the download changed.
- **3,919 modules instead of about 1,000**, and a generated file that has to stay in step with the
  compiler.
- **An async boundary everywhere.** Screens gate on `useCourseIndex()`, `loadLesson()` and
  `loadVocabulary()` with loading and retry states, even though shipped content never really
  fails to load.

**What would prove it wrong:**
- A device timing showing cold start *didn't* improve. For example, if Metro's module
  initialization or the size of the generated map dominates, or if something `require`s the
  index eagerly at launch. That's the measurement `PERFORMANCE.md` asks release testing to take,
  and it hasn't been taken yet.
- First-lesson-open latency getting noticeably worse, since the unit's module is now evaluated at
  that moment instead of at launch.
- **The update path, attacked twelve days later.** The round-2 mobile review
  (`opusreport/round2/plan-mobile.md`, uncommitted at the time of writing) goes after exactly
  this code. Two of its findings check out against the committed tree when you read it for this
  journal. First, every mobile request, including the 26.8 MB bundle download, goes through
  `request()` in `apps/mobile/src/lib/api.ts` with a 15-second abort, so a slow connection may never
  finish an update. Second, `saveContentVersion` starts with `DELETE FROM kv WHERE key LIKE
  'content:%'`, which removes the rows a running `downloadedLoader` reads lazily. That contradicts
  the "used from the next launch, never mid-session" promise for anyone already on downloaded
  content. A third finding, that `withTransactionAsync` on the shared connection can interleave
  with the sync worker's synchronous transactions, is plausible and wasn't verified here. None of
  this undoes the startup win. It shows the *second* half of the refactor (downloads) got less
  scrutiny than the first (shipped content), which is common: the path you measured gets the
  care.

## Transferable principle

Before optimizing, know whether you're reducing *bytes shipped* or *work done*, and when that work
happens. They're different goals with different measurements. Report the one you measured, and
label the one you inferred.

## Interview angle

"We split a 27 MB embedded JSON course into lazily required modules on React Native, and the
Hermes bundle came out the same size. That was expected: Hermes stores it as bytecode either way.
The win is that module factories only run on first `require`, so launch stops building a
27 MB object graph. We hadn't timed it on a device yet, so I'd present it as the mechanism plus
the measurement still owed." Interviewers probe exactly this gap between what you inferred and
what you measured.
