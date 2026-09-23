# 14: From "measured, no split needed" to a 640 KB build budget

## Date / commit(s)

- 2026-08-14 · `517a4a4` (`docs/OPUS-DOC.md` §2.4): web bundle measured at 44 units. The decision
  is not to split.
- 2026-09-07 · `442091b`: course version 8, 2,850 units. The web app still imports the whole
  bundle.
- 2026-09-08 · `90873c3` "Optimize app loading…": per-unit split, a compact API catalog, and a
  3 MB per-route JavaScript budget in the build verifier.
- 2026-09-11 · `6da79a1` "Web: fetch the unit index instead of bundling it (2.15 MB → 0.40 MB
  initial JS)": the budget drops to 640 KB.

## What happened

From the first commit, the web app did `import bundleJson from "@aral/content/bundle"`, compiling
the whole course into the client JavaScript. `SPEC.md` ARCH-05 chose it as the simplest
online-first setup, and a comment in `apps/web/src/lib/content.ts` said so.

In August, tripling the content raised the obvious worry, and the session did the right thing:
it **measured instead of guessing**. *"First Load JS is 228 kB gzipped at 44 units … That is
within budget, so the build-time import stays and the app keeps working fully offline. No
code-split was needed. … re-check if the course grows again."*

Three weeks later the course was 56 times larger, and nobody re-checked. By `docs/PERFORMANCE.md`'s
own before/after table, the home route shipped **27,281,676 bytes** of JavaScript (4.7 MB
gzipped), almost all of it one shared chunk containing the full course. The build verifier
added in `442091b` checked the API function trace. It didn't measure client JavaScript at all.

Then there were two refactors in four days:

1. **`90873c3`, split by unit.** The compiler emits `unit-<hash>.json` per unit, a vocabulary file,
   64 review partitions, and an `index.json` of titles. `CourseContentLoader` fetches a unit when
   a lesson opens. The API stops parsing the full course and loads a compact `sync_catalog.json`
   (lesson id, XP, exercise count): 94.2% less startup JSON, per `PERFORMANCE.md`. The home route drops to 2,255,714
   bytes. **A budget appears**: `verify-vercel-build.mjs` fails the build if any learning route's
   initial JS exceeds 3 MB.
2. **`6da79a1`, take the index out too.** The September review pointed out that the 1.85 MB index
   was still compiled into every route. Now the browser imports only a 3.4 KB `bootstrap.json`
   (metadata, tiers, hashed filenames), and the index is a hashed, immutable file fetched once.
   The home route is 419,430 bytes. The budget tightens to **640 KB** and now measures *every*
   app route from Next's build manifest, not a fixed list, *"so a new page cannot slip past."*

## The junior move

In August: skip the measurement ("it's fine") or split early anyway ("bundles should always be
split"). The first ignores a real risk. The second adds a loading state and an online dependency
to every page to solve a problem that, at 44 units, didn't exist yet.

In September: fix the 27 MB with a split, see the number fall, and close the ticket.

## The senior move

The August decision was *correct*. Measuring, choosing the simpler design, and recording a
trigger for revisiting it is exactly right. The failure was that the trigger lived in prose. "Re-
check if the course grows" depends on someone remembering it, and the person growing the course
by 56× three weeks later was focused on content.

**Turn the revisit trigger into an executable check.** That's what the budget in
`verify-vercel-build.mjs` is. Its comment gives the history, so the next person understands the
number: *"A full curriculum import once made every learning route ship 26 MB of JS; importing
just the unit index still cost 2.15 MB. … the budget is tight on purpose: a route that imports
course data again fails here."* A second guard sits closer to the cause: the `web-assets.test.ts`
case "bootstrap is tiny and points at a hashed index equal to `index`".

**Set the budget near the current value, not at a comfortable ceiling.** 3 MB above a 2.15 MB
reality would allow a 40% regression without complaint. 640 KB above ~410 KB leaves room for
features and still catches anyone who re-imports course data.

**Report what you measured, and only that.** `PERFORMANCE.md` is careful in a way worth copying:
the figures are *"uncompressed unique layout-plus-route chunk sizes … not transfer sizes and not
page-load timings"*, and *"no controlled before/after page-load timing was obtained on this slow
host, so these results do not establish a wall-clock speedup ratio."* A smaller bundle almost
certainly loads faster, but "almost certainly" isn't a measurement, and the document doesn't
pretend.

**Make the async path boring.** Once content is fetched, every failure mode of the network
applies. `CourseContentLoader` shares in-flight promises (concurrent callers make one request),
doesn't cache failures (a failed download can be retried), rejects an index that disagrees with
the bootstrap's version or unit count, and bounds its unit cache. Pages gate on `useCourseIndex()`,
backed by `useSyncExternalStore`, the same way they gate on progress.

## Evidence

- `scripts/verify-vercel-build.mjs`: `JS_BUDGET_BYTES`, the loop over `appManifest.pages`, and the
  comment above it.
- `apps/web/src/lib/content.ts`: imports only `@aral/content/web-bootstrap`; `useCourseIndex`,
  `loadCourseIndex`.
- `packages/core/src/content-loader.ts`: `CourseContentLoader` (`loadIndex`, `pendingIndex`,
  `loadUnit`, the `.catch` blocks that clear failed promises). It moved here from web in
  `3f4192e` (entry 16).
- `packages/content/src/web-assets.ts`, `packages/content/src/web-assets.test.ts`.
- `apps/api/src/catalog.ts`: the compact reward catalog.
- `docs/PERFORMANCE.md`: both before/after tables and the caveats. `docs/OPUS-DOC.md` §2.4.
- `git show 442091b:apps/web/src/lib/content.ts`: the full-bundle import.

## What it cost / what would prove it wrong

**Cost.** The web app no longer carries the curriculum in its JavaScript, so a loaded tab that goes
offline can't open a unit it hasn't already fetched. Opening an uncached unit needs the network, and
`PERFORMANCE.md` says so: *"a complete offline web curriculum is not promised."* Every page now
has loading and retry states. After a deploy, an old tab can point at a hashed file that no
longer exists, and only a reload fixes it. The index is still ~1.8 MB raw (~250 KB gzipped) on
first visit. The per-tier index split was deferred because core's unlock helpers need whole-course
lesson lists.

**What would prove it wrong:**
- Field data (which doesn't exist yet; the opus backlog's WEB-15 proposes collecting Core Web
  Vitals) showing no improvement in real load times. That's possible if the index fetch on slow
  mobile networks now blocks the first *useful* paint about as long as parsing used to.
- The budget firing on legitimate feature work often enough that people raise it by reflex. A
  budget that's always being bumped has stopped being a decision.

## Transferable principle

"Measured it, it's fine for now, revisit if X" is a good decision only if X is checked by a
machine. Turn revisit triggers into build-time budgets set close to today's value, with a comment
saying what regression the number exists to catch. And report measurements with their exact
scope.

## Interview angle

"In August we measured the web bundle, found it fine, and consciously kept the simple design
with a note to re-check if content grew. It grew 56×, nobody re-checked, and routes shipped 27 MB
of JavaScript. We split content per unit, then moved the index out, going from 2.15 MB to 0.40 MB
per route. The part I'd emphasise is the build-time budget: 640 KB on every route, with a comment
explaining the history. The August note failed because it depended on memory, so we replaced it
with a check." Be precise that the sizes are uncompressed bundle bytes, not load times. That
precision is itself a senior signal.
