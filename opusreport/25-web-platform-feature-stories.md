# 25 web-platform feature stories and implementation plans for Aral

**Status: planning only.** Nothing in this document has been implemented. Writing it changed no
source file, added no dependency, ran no migration and shipped no release.

Prepared 9 September 2026 against the files on disk at the repository root, which are
byte-identical to the pushed branch `release/small-production-20260907`. Note that the everyday
checkout is on the older `content/tiers-quests-double-content`, so `git status` there reports
those files as untracked — see the [engineering report](ENGINEERING-REPORT.md) §7.1. Re-read the
named files before starting a story; integration points move.

This is a **third, separate backlog**, alongside the
[25 junior stories](../astradocs/25-junior-feature-stories-and-implementation-plans.md) and the
[30 midlevel stories](../astradocs/30-midlevel-feature-stories-and-implementation-plans.md).
Neither of those is a prerequisite and neither should be assumed implemented. Where a story here
would collide with one there, the text says so.

## Why this backlog exists

The two existing backlogs are strong on *product* features — things a learner asks for. They are
deliberately light on the **web platform itself**. Aral is a Next.js application that currently
has:

- one document title and description for every route, no Open Graph data, no `robots.txt`, no
  sitemap, and no favicon;
- no Content-Security-Policy;
- every page marked `"use client"`, with the 1.85 MB course index **imported into the client
  bundle at build time** — which is most of the ~2.15 MB of initial JavaScript each route ships;
- no service worker, so the web app is online-only while the mobile app is offline-first;
- an offline write queue living in `localStorage`, one key per event, with no quota strategy;
- no end-to-end browser tests, no accessibility automation, and no field performance data;
- no password reset, no account deletion, and no data export.

Every one of those is a normal, well-understood web-engineering topic. The stories below cover
them, ordered so that each reinforces skills the codebase already demonstrates rather than
introducing unrelated infrastructure.

## How to use this document

One story per branch and pull request. Effort is focused implementation time after setup —
reading, debugging and review are extra. The plans describe the *intended first version*: do not
expand a header into a policy framework, a fetch cache into a CDN strategy, or a test file into a
new testing platform.

Difficulty bands:

- **Junior** — one surface, no new contract, no concurrency. Reinforces HTML, HTTP and the
  framework's own conventions.
- **Mid** — a contract between two layers, or a build/CI change that other people then depend on.
- **Senior** — changes a boundary that already has correctness guarantees (rendering, storage,
  auth, caching). These need a rollback plan and a written argument for why existing invariants
  still hold.

### Story index

| ID | Requested feature | Band | Area | Effort |
| --- | --- | --- | --- | --- |
| WEB-01 | Give every route its own title and description | Junior | Web | 3–5 hours |
| WEB-02 | Add app icons, theme color and a web app manifest | Junior | Web | 4–6 hours |
| WEB-03 | Serve `robots.txt` and a sitemap | Junior | Web | 4–6 hours |
| WEB-04 | Replace ad-hoc loading text with route skeletons | Junior | Web | 5–7 hours |
| WEB-05 | Say something useful when JavaScript is unavailable | Junior | Web | 3–5 hours |
| WEB-06 | Mark Tagalog text with its own language attribute | Junior | Web + mobile | 5–7 hours |
| WEB-07 | Generate social preview images at build time | Mid | Web | 1–2 days |
| WEB-08 | Add a statically rendered landing page for visitors | Mid | Web | 2–3 days |
| WEB-09 | Code-split the exercise renderers | Mid | Web | 1–2 days |
| WEB-10 | Report a per-route JavaScript budget in CI | Mid | Tooling | 1–2 days |
| WEB-11 | Add ETags and conditional requests for content | Mid | API + web | 2–3 days |
| WEB-12 | Handle rate limiting honestly with `Retry-After` | Mid | Web + API | 2–3 days |
| WEB-13 | Announce route changes and manage focus | Mid | Web | 2–3 days |
| WEB-14 | Extract interface text and add a second UI language | Mid | Web + core | 3–4 days |
| WEB-15 | Collect first-party errors and Core Web Vitals | Mid | Web + API | 3–4 days |
| WEB-16 | Run automated accessibility checks over key routes | Mid | Tooling | 2–3 days |
| WEB-17 | Prefetch the next unit's content while idle | Mid | Web | 2–3 days |
| WEB-18 | Render the course map on the server | Senior | Web | 4–6 days |
| WEB-19 | Add a Content-Security-Policy with per-request nonces | Senior | Web + deploy | 3–5 days |
| WEB-20 | Make the web app work offline with a service worker | Senior | Web | 5–7 days |
| WEB-21 | Move the web outbox to IndexedDB | Senior | Web | 4–6 days |
| WEB-22 | Coordinate tabs with BroadcastChannel and Web Locks | Senior | Web | 4–5 days |
| WEB-23 | Add end-to-end browser tests to CI | Senior | Tooling | 4–6 days |
| WEB-24 | Let a learner reset a forgotten password | Senior | API + web + db | 5–7 days |
| WEB-25 | Let a learner delete their account and export their data | Senior | API + web + db | 4–6 days |

**Suggested order.** Start with WEB-01, then WEB-03 and WEB-05 to learn the App Router's server
side. Do WEB-10 before WEB-09 or WEB-18 so you can measure what you changed. Do WEB-13 and
WEB-16 before claiming any accessibility improvement. Leave WEB-18, WEB-20, WEB-21 and WEB-22
until you can explain the current hydration, storage and cross-tab behaviour from memory. WEB-24
and WEB-25 touch authentication and deletion; pair on them.

## Codebase map for these stories

| Concern | Existing entry points | Contract to understand |
| --- | --- | --- |
| Document shell and metadata | [layout.tsx](../apps/web/src/app/layout.tsx) | One global `metadata` export; an inline theme script runs before first paint. |
| Route components | [page.tsx](../apps/web/src/app/page.tsx), [words](../apps/web/src/app/words/page.tsx), [stats](../apps/web/src/app/stats/page.tsx), [lesson](../apps/web/src/app/lesson/[lessonId]/page.tsx) | All four are `"use client"`. There are no server components below the layout today. |
| Course content in the browser | [content.ts](../apps/web/src/lib/content.ts), [content-loader.ts](../apps/web/src/lib/content-loader.ts) | The index is a **build-time import**; units, vocabulary and review partitions are fetched from `/_course/web/<hashed>.json`. |
| Static content preparation | [prepare-content.mjs](../apps/web/scripts/prepare-content.mjs), [web-assets.ts](../packages/content/src/web-assets.ts) | Hashed filenames are content-addressed; `index.json` itself is **not** copied into `public/`. |
| HTTP headers and tracing | [next.config.mjs](../apps/web/next.config.mjs) | Sets `nosniff`, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy` and immutable caching for `/_course/`. No CSP. |
| API client | [api.ts](../apps/web/src/lib/api.ts) | One `request` helper, 15-second abort, `ApiError` carries the status. |
| Progress, auth and sync in the browser | [progress.tsx](../apps/web/src/lib/progress.tsx), [progress-storage.ts](../apps/web/src/lib/progress-storage.ts) | Generation counters fence account switches; tabs coordinate through the `storage` event; the outbox is one `localStorage` key per event. |
| Server (both hosting paths) | [app.ts](../apps/api/src/app.ts), [content routes](../apps/api/src/routes/content.ts), [embedded handler](../apps/web/src/pages/api/[[...path]].ts) | The same Fastify app serves standalone and in-process under Vercel; large content requests are redirected to static assets. |
| Auth and schema | [routes/auth.ts](../apps/api/src/routes/auth.ts), [auth.ts](../apps/api/src/auth.ts), [schema.ts](../packages/db/src/schema.ts) | Argon2, 15-minute JWTs, hashed rotating refresh-token families, cascade deletes from `users`. |
| Build verification | [verify-vercel-build.mjs](../scripts/verify-vercel-build.mjs), [finalize-vercel-trace.mjs](../scripts/finalize-vercel-trace.mjs) | The web build already fails on a per-route JavaScript budget and on packaging mistakes. |
| Deployment surfaces | [Caddyfile](../deploy/Caddyfile), [release-check.yml](../.github/workflows/release-check.yml), [proxy-smoke.mjs](../scripts/proxy-smoke.mjs) | HSTS comes from Caddy on the single-host path only. CI asserts headers, TLS, redirects and body limits. |

## Rules that apply to every story here

1. **`/sync` stays the only progress write path.** No story below adds a progress-mutating
   endpoint, and none of them writes to `UserProgress` directly. WEB-25 deletes an account; that
   is not a progress mutation.
2. **Do not change grading, XP, hearts, unlock or quest rules.** A caching header is not a game
   rule. If a change to rendering alters what a learner sees mid-lesson, that is a bug, not a
   feature.
3. **Keep browser APIs out of `packages/core`.** `core` is pure TypeScript with no platform
   imports, and both the server and the mobile app depend on that. WEB-14 puts message
   *catalogues* in a shared place only if they stay data.
4. **Anything a crawler or an anonymous visitor can reach must contain no learner data.**
   WEB-03, WEB-07 and WEB-08 render public content only — no progress, no email, no tokens.
5. **New client storage uses its own versioned key and validates on read.** Never call
   `localStorage.clear()`. Never touch `aral.auth` or the `aral.progress.v2.*` keys from a
   feature that is not the progress store — WEB-21 is the only story permitted to change them,
   and it must migrate rather than discard.
6. **A caching or offline change must not be able to serve one account's data to another.**
   Content payloads are public and safely cacheable; `/me` and `/sync` responses are not, and
   already carry `no-store`.
7. **Telemetry is first-party, sampled, and carries no personal data.** No third-party analytics
   vendor. WEB-15 sets the precedent the rest of the app should follow.
8. **Prove performance claims with a measurement, not a description.** WEB-10 exists so later
   stories can say "3.1 MB → 1.2 MB" instead of "much smaller".
9. **Keep changes reviewable.** A metadata story does not need a CMS. A nonce does not need a
   policy engine. A single E2E test does not need a fixtures framework.

## Setup

Inspect `git status --short` first, and check which branch you are on. At the time of writing
the root checkout is on an older branch than the files it contains, so `git status` reports
thousands of committed files as untracked. Confirm where the current work actually lives before
branching, and never reset, clean or stash to make the output look tidy.

Node 24 and the repository's pinned pnpm through Corepack. From the repository root in
PowerShell:

~~~powershell
node --version
corepack pnpm --version
corepack pnpm install --frozen-lockfile
corepack pnpm content:build
corepack pnpm --filter @aral/ui build
node apps/web/scripts/prepare-content.mjs
$env:NEXT_PUBLIC_API_URL = '/api'
corepack pnpm web:dev
~~~

Several stories here only show their effect in a **production** build — metadata, streaming,
code splitting, service workers, CSP and bundle size all behave differently in development:

~~~powershell
corepack pnpm --filter @aral/web build
corepack pnpm --filter @aral/web start
~~~

Account and API work needs a migrated **disposable** PostgreSQL database; see
[the Vercel guide](../docs/VERCEL.md). Never point `TEST_DATABASE_URL` or `DATABASE_URL` at
production data.

### Verification groups

| Group | Commands |
| --- | --- |
| **W** web | `corepack pnpm --filter @aral/web test` and `… typecheck` |
| **A** API | `corepack pnpm --filter @aral/api test` and `… typecheck` |
| **C** core | `corepack pnpm --filter @aral/core test` and `… typecheck` |
| **T** content | `corepack pnpm --filter @aral/content test` and `… typecheck` |
| **D** schema | `corepack pnpm --filter @aral/db typecheck` plus disposable-Postgres checks |
| **B** packaging | `corepack pnpm --filter @aral/web build` (runs the trace finalizer and budget verifier) |
| **R** release | `corepack pnpm release:check` |

Note for every story: the web app has **no component-test harness**, by an explicit decision
recorded in [docs/TESTING.md](../docs/TESTING.md). Do not add one to assert a button label. Put
new logic in a plain module and unit-test that; check the rendering by hand, and record the
steps in the pull request. WEB-23 is the one story that deliberately changes this position, and
it argues the case rather than assuming it.

---

# Junior stories

## WEB-01 — Give every route its own title and description

**User story:** As someone with six tabs open, I want each Aral tab to say which page it is, so I
can find the lesson I was in without clicking through all of them.

**Current gap and learning goal:** [layout.tsx](../apps/web/src/app/layout.tsx) exports a single
`metadata` object, so every route — course map, phrasebook, statistics, login, and every lesson —
shares the title "Aral — Learn Tagalog". Learn the App Router's `metadata` and
`generateMetadata` exports, and where the boundary sits between them and client components.

**Size and dependencies:** 3–5 hours. No prerequisite. Touches routing metadata only; no
component logic changes.

**Read first:** [layout.tsx](../apps/web/src/app/layout.tsx), all five route files under
[apps/web/src/app](../apps/web/src/app), and [content.ts](../apps/web/src/lib/content.ts) for how
a lesson title is looked up.

**Acceptance criteria**

- Course map, phrasebook, statistics, login and register each have a distinct, human-readable
  title and a description that matches what the page does.
- The layout defines a title `template` so route titles read consistently (for example
  `Phrasebook · Aral`), and the site name is not repeated twice in any title.
- A lesson route's title includes the lesson's own title; an unknown lesson id falls back to a
  generic title rather than throwing or rendering `undefined`.
- Titles are visible in the built application, not only in development.
- No learner data appears in any title or description — no email, no XP, no streak.

**Implementation plan**

1. Confirm the constraint before writing code: a file with `"use client"` at the top **cannot**
   export `metadata`. All four content routes are client components today. Do not delete their
   `"use client"` directive to make metadata work — that is WEB-18's job and it is a much larger
   change.
2. Use the standard split instead: keep each route's existing component, and add a sibling
   server file that owns metadata. The simplest version is to rename the current file to
   `page-client.tsx` (keeping `"use client"`) and create a server `page.tsx` that exports
   `metadata` and renders the client component. Do this one route at a time.
3. In [layout.tsx](../apps/web/src/app/layout.tsx), change `title` to an object with `default`
   and `template`. Keep the existing description as the default description.
4. For the lesson route, export an async `generateMetadata({ params })`. Resolve the lesson title
   through the existing index lookup rather than fetching a unit payload — the index already has
   every lesson title, and loading a unit for a page title would be wasteful.
5. Guard the lookup: an unknown id must produce a fallback title such as `Lesson · Aral`, not an
   exception. Remember that the route already renders its own not-found state for that case.
6. Do not add Open Graph fields here. WEB-07 owns those, and adding half of them now produces
   social previews that look broken.
7. Check the rendered `<head>` in the production build for each route, including a lesson.

**Verification:** Group W, then group B. Manually open all five routes plus one lesson in a
production build and read the tab titles. Confirm a nonexistent lesson id
(`/lesson/does-not-exist`) still renders its existing not-found state with a sensible title.

**Review trap / teach-back:** Explain why `export const metadata` silently does nothing in a
`"use client"` file, and why the fix is a new server file rather than removing the directive.

---

## WEB-02 — Add app icons, theme color and a web app manifest

**User story:** As a learner who keeps Aral on my phone's home screen, I want it to have its own
icon and a browser bar that matches the app, instead of a blank page icon.

**Current gap and learning goal:** [apps/web/public](../apps/web/public) contains only the
generated `_course` directory. There is no favicon, no apple-touch icon, no `theme-color` and no
web app manifest, so every browser falls back to a default document icon. Learn the icon and
manifest conventions the App Router supports through file names, and how `theme-color` interacts
with the existing dark-mode script.

**Size and dependencies:** 4–6 hours. Independent, but do it before WEB-20 — a service worker
without a manifest gets you an offline app that still cannot be installed.

**Read first:** [layout.tsx](../apps/web/src/app/layout.tsx) (especially the pre-paint theme
script), [globals.css](../apps/web/src/app/globals.css) for the palette,
[packages/ui/src/index.ts](../packages/ui/src/index.ts) for the token source of truth, and
[next.config.mjs](../apps/web/next.config.mjs) for existing caching rules.

**Acceptance criteria**

- A favicon appears in the browser tab in a production build, in both light and dark browser
  themes.
- Apple touch icon and at least 192px and 512px maskable icons exist and are referenced from a
  manifest.
- The manifest declares name, short name, start URL, display mode, background and theme colours,
  and the icons above; it validates in the browser's application inspector with no errors.
- `theme-color` has a light value and a dark value, and matches the tokens rather than a
  hand-picked hex.
- Icon colours come from the shared design tokens, so a palette change does not leave the icon
  behind.

**Implementation plan**

1. Decide the mark first, on paper. A single letter or a simple glyph on the brand green is
   enough; do not block this story on a logo design process.
2. Produce one source SVG. Generate the raster sizes from it with a documented one-line command
   and commit both the source and the outputs — a future contributor must be able to regenerate
   them without guessing.
3. Use the framework's file conventions rather than hand-written `<link>` tags: an `icon` and an
   `apple-icon` file in the app directory are picked up automatically and get correct hashed
   URLs. Confirm the emitted `<head>` afterwards.
4. Add the manifest. Set `start_url` to `/`, `display` to `standalone`, and `id` explicitly so a
   later change of start URL does not create a second installed app.
5. Read the light and dark background values from [`packages/ui`](../packages/ui/src/index.ts)
   rather than copying hex strings — the UI package is the single source of truth and generates
   `tokens.css` at build time.
6. Provide `theme-color` twice with `media` attributes for `prefers-color-scheme`. Check it does
   not fight the inline pre-paint script in the layout, which sets `data-theme` on the root
   element and is deliberately allowed to run before anything paints.
7. Mark the 512px icon `purpose: "maskable"` and check it against a maskable-icon preview so the
   glyph is not clipped inside the safe zone.
8. Do not register a service worker in this story. Installability without offline support is a
   legitimate intermediate state and keeps the diff reviewable.

**Verification:** Group B. In a production build, inspect the application panel of a Chromium
browser: manifest parsed, icons resolved, no warnings. Check the tab icon in light and dark. On
an Android device or emulator, add to home screen and confirm the icon and the splash colour.

**Review trap / teach-back:** Explain why an installed app's `start_url` and `id` matter, and why
committing generated icons is the right call here even though the repository otherwise ignores
build output.

---

## WEB-03 — Serve `robots.txt` and a sitemap

**User story:** As the person launching Aral, I want search engines to index the pages that
should be public and skip the ones that should not, so the app can be found without exposing
account routes.

**Current gap and learning goal:** There is no `robots.txt` and no sitemap. Learn the App
Router's file-based `robots` and `sitemap` conventions — which will also be the first
server-executed code in the app directory — and think carefully about which routes are public.

**Size and dependencies:** 4–6 hours. Independent. Far more useful once WEB-01 and WEB-08 exist,
but it does not depend on them.

**Read first:** [apps/web/src/app](../apps/web/src/app) route files,
[content.ts](../apps/web/src/lib/content.ts) for the course index shape,
[next.config.mjs](../apps/web/next.config.mjs), and
[vercel.json](../apps/web/vercel.json) for how the project is built.

**Acceptance criteria**

- `/robots.txt` is served with the correct content type and points at the sitemap's absolute URL.
- Account routes (`/login`, `/register`) and the API prefix are disallowed; the public routes are
  allowed.
- `/sitemap.xml` lists the stable public routes and validates against the sitemap schema.
- The site URL comes from configuration, not a hard-coded domain, and preview deployments do not
  advertise the production hostname.
- No route requiring an account, and no learner-specific URL, appears in either file.

**Implementation plan**

1. List every route and classify it: public (course map, phrasebook, and — once WEB-08 lands —
   the landing page), account-only (`/login`, `/register`), and machine (`/api/*`, `/_course/*`).
   Write the list into the pull request; this is the real decision in the story.
2. Decide about lesson routes explicitly. There are **11,397** of them. A sitemap that enumerates
   them is large, expensive to generate, and lists pages a signed-out visitor cannot use because
   lessons unlock in order. Recommended first version: **do not** list individual lessons. Say so
   in a comment so the next person does not "fix" it.
3. Add a `robots` file in the app directory returning rules plus the sitemap URL. Use the
   framework's typed return shape rather than writing the text by hand.
4. Add a `sitemap` file returning the public routes with `lastModified`. For pages whose content
   is driven by the course bundle, derive `lastModified` from the bundle version rather than
   `Date.now()`, so the value is stable between builds of the same content.
5. Introduce a single configuration value for the canonical origin — an environment variable read
   at build time with a documented default. Add it to
   [`apps/web/.env.example`](../apps/web/.env.example) and to
   [docs/VERCEL.md](../docs/VERCEL.md).
6. Handle preview deployments: when the origin is not the configured production one, return
   `Disallow: /` for all agents. A preview environment that gets indexed is a real, hard-to-undo
   problem.
7. Add a `canonical` URL to the layout metadata using the same origin value, so preview and
   production copies of a page do not compete.
8. Extend [proxy-smoke.mjs](../scripts/proxy-smoke.mjs) with two assertions: `/robots.txt`
   returns 200 with `text/plain`, and `/sitemap.xml` returns 200 with an XML content type.

**Verification:** Group W and group B. Fetch both files from a production build. Validate the
sitemap XML. Set the origin variable to a fake preview value and confirm the disallow-all
behaviour. Run [proxy-smoke.mjs](../scripts/proxy-smoke.mjs) against the local production server.

**Review trap / teach-back:** `robots.txt` is a crawling instruction, not an access control.
Explain what it does and does not prevent, and why account routes still need real authorization
regardless of what the file says.

---

## WEB-04 — Replace ad-hoc loading text with route skeletons

**User story:** As a learner on a slow connection, I want the page to show the shape of what is
loading instead of a bare "Loading…" line, so the app feels like it is working rather than stuck.

**Current gap and learning goal:** Each client route renders its own loading string while the
progress provider hydrates and content downloads. Learn the App Router's `loading.tsx` convention
and the difference between *navigation* loading (framework-owned) and *data* loading
(component-owned) — they are not the same thing and this app has both.

**Size and dependencies:** 5–7 hours. Independent, but read WEB-17 first if you want to
understand where this stops and streaming begins.

**Read first:** [page.tsx](../apps/web/src/app/page.tsx),
[stats/page.tsx](../apps/web/src/app/stats/page.tsx),
[words/page.tsx](../apps/web/src/app/words/page.tsx),
[lesson route](../apps/web/src/app/lesson/[lessonId]/page.tsx),
[globals.css](../apps/web/src/app/globals.css), and
[ContentLoadError.tsx](../apps/web/src/components/ContentLoadError.tsx) for the existing failure
UI you must not duplicate.

**Acceptance criteria**

- Each of the four content routes shows a skeleton whose layout matches the real content closely
  enough that nothing jumps when the content arrives.
- Skeletons are announced to assistive technology once — as a polite status, not a stream of
  updates — and are removed from the accessibility tree when content appears.
- Animation is suppressed under `prefers-reduced-motion`; the skeleton is still visible, just
  static.
- Existing empty, error and retry states are untouched. A skeleton must never replace an error.
- The skeleton appears within the same frame as the navigation, not after a delay.

**Implementation plan**

1. Distinguish the two cases carefully. `loading.tsx` covers the gap while a route segment's own
   code and data load. It does **not** cover the app's own asynchronous content fetches inside
   [content-loader.ts](../apps/web/src/lib/content-loader.ts), which happen after the component
   mounts. This story covers both, using different mechanisms.
2. Build one small presentational skeleton component with a documented set of block shapes.
   Resist a generic "skeleton engine"; four routes need perhaps three shapes.
3. Style with the existing tokens and a single shimmer keyframe in
   [globals.css](../apps/web/src/app/globals.css). Wrap the animation in a
   `@media (prefers-reduced-motion: reduce)` override that disables it.
4. Add a `loading.tsx` per route segment composing those shapes. Keep them cheap — a loading file
   that imports the real page's dependencies defeats its own purpose.
5. Replace the in-component "Loading…" strings with the same skeleton, but keep the existing
   distinction between *not ready yet* and *failed* — the failure branch must continue to render
   [ContentLoadError](../apps/web/src/components/ContentLoadError.tsx).
6. Mark the skeleton container `role="status"` with `aria-live="polite"` and a single text label
   such as "Loading your course". Do not put live regions on each shape; a screen reader user
   should hear one announcement, not twelve.
7. Measure the real content's dimensions before finalising the shapes. A skeleton that is the
   wrong height causes exactly the layout shift it was meant to avoid.
8. Check the lesson route specifically. A skeleton must never appear over a session already in
   progress; freezing lesson state at entry is an existing invariant.

**Verification:** Group W and group B. Throttle the network to slow 3G in devtools and navigate
between all four routes, watching for layout shift as content lands. Repeat with reduced motion
enabled at the OS level. Navigate with a screen reader and confirm one announcement per
navigation.

**Review trap / teach-back:** Explain why `loading.tsx` does not fire for a fetch started inside
`useEffect`, and why a skeleton whose height differs from the real content is worse than a
spinner.

---

## WEB-05 — Say something useful when JavaScript is unavailable

**User story:** As a visitor whose browser blocked the app's scripts — a strict privacy
extension, a corporate proxy, a failed deploy — I want to be told what happened instead of
staring at a blank page.

**Current gap and learning goal:** Every route is a client component, so with scripts disabled or
failing the document renders an empty body. There is no `<noscript>` content and no
unsupported-browser message. Learn the progressive-enhancement baseline: what the server sends
before any script runs, and what a crawler or a text browser actually sees.

**Size and dependencies:** 3–5 hours. Independent. This is deliberately *not* a promise to make
the app work without JavaScript — say that plainly in the pull request.

**Read first:** [layout.tsx](../apps/web/src/app/layout.tsx),
[globals.css](../apps/web/src/app/globals.css),
[error.tsx](../apps/web/src/app/error.tsx) and
[not-found.tsx](../apps/web/src/app/not-found.tsx) for the tone of existing failure copy.

**Acceptance criteria**

- With JavaScript disabled, every route renders a styled message explaining that Aral needs
  JavaScript, plus a one-sentence description of what Aral is.
- The message is styled by CSS alone — it must look intentional, not like unstyled fallback text.
- The message is hidden entirely when scripts run; it never flashes during hydration.
- The document still has a correct language attribute, title and description without JavaScript.
- The block contains no learner data and no links to account routes.

**Implementation plan**

1. Verify the current behaviour first and record it: load the production build with scripts
   disabled and screenshot the blank result. That screenshot is the "before" in the pull request.
2. Add a `<noscript>` block inside `<body>` in [layout.tsx](../apps/web/src/app/layout.tsx),
   above the provider. Keep it short: what Aral is, that JavaScript is required, and one
   suggestion (enable scripts, or check an extension).
3. Style it in [globals.css](../apps/web/src/app/globals.css) with the existing card and
   typography classes so it inherits the palette. Remember the pre-paint theme script will not
   have run, so the block must be legible in the light default.
4. Do not use `display: none` on a wrapper toggled by JavaScript. `<noscript>` content is not
   rendered at all when scripts are enabled — that is the whole point, and it means there is no
   flash to manage.
5. Consider the adjacent case: scripts *enabled* but the bundle fails to load. That is a
   different failure and `<noscript>` does not cover it. Note it as an explicit non-goal, and
   mention that WEB-20's offline fallback is where it would be handled.
6. Confirm the skip link and the `lang` attribute still behave with scripts off — both are
   server-rendered and should be unaffected.
7. Add one line to [proxy-smoke.mjs](../scripts/proxy-smoke.mjs) asserting the home page's HTML
   contains the noscript marker, so a future rendering change cannot silently delete it.

**Verification:** Group B. Disable JavaScript in the browser and visit all routes in a production
build. View source and confirm the block is present in the server-rendered HTML, not injected.
Re-enable scripts and confirm no flash. Run [proxy-smoke.mjs](../scripts/proxy-smoke.mjs).

**Review trap / teach-back:** Explain the difference between "the HTML contains the content" and
"the content is visible after hydration", and why a crawler that does not execute scripts sees
the first but not the second.

---

## WEB-06 — Mark Tagalog text with its own language attribute

**User story:** As a learner using a screen reader, I want Tagalog words read with Tagalog
pronunciation rather than mangled as English, so I can actually hear what I am learning.

**Current gap and learning goal:** The document is `lang="en"`, and every Tagalog prompt, answer,
word chip and phrasebook entry inherits it. A screen reader will read `Magandang umaga` with
English phonetics. This also matters to the existing speech fallback, which already asks for a
`fil-PH` voice in [audio.ts](../apps/web/src/lib/audio.ts) — the visual text and the spoken text
currently disagree about what language they are. Learn how `lang` works on nested elements and
why mixed-language documents need it.

**Size and dependencies:** 5–7 hours across web and mobile. No prerequisite. Overlaps
conceptually with WEB-14 but is independent of it: this story marks *content* language, WEB-14
handles *interface* language.

**Read first:** [types.ts](../packages/core/src/types.ts) — note `baseLang` and `targetLang` on
the bundle; [LessonPlayer.tsx](../apps/web/src/components/LessonPlayer.tsx); every file under
[apps/web/src/components/exercises](../apps/web/src/components/exercises);
[words/page.tsx](../apps/web/src/app/words/page.tsx);
[audio.ts](../apps/web/src/lib/audio.ts); and on mobile,
[LessonPlayer.tsx](../apps/mobile/src/components/LessonPlayer.tsx).

**Acceptance criteria**

- Target-language text carries `lang="tl"` (or the bundle's `targetLang`) at the smallest
  sensible element; base-language text stays in the document language.
- Every exercise type is covered: choice options, tap chips and the assembled answer, the listen
  answer, matching pairs on the Tagalog side, fill-blank sentences, arrange tokens, and dialogue
  lines with their English glosses correctly *not* marked.
- Phrasebook entries mark the lemma as Tagalog and the translation as English.
- The value comes from the bundle's `targetLang`/`baseLang`, not a literal `"tl"` scattered
  through components.
- On mobile, the equivalent accessibility language hint is set where the platform supports it,
  and where it does not, the pull request says so rather than pretending.

**Implementation plan**

1. Make an inventory before editing: list every place Tagalog is rendered. Work from the exercise
   type union in [types.ts](../packages/core/src/types.ts) so you cannot miss a type — there are
   seven, and `dialogue` mixes both languages inside one component.
2. Note the direction problem in `translate_taps`: `direction` decides whether `prompt` is
   Tagalog and the answer English, or the reverse. Marking these backwards is worse than not
   marking them, because the screen reader will confidently mispronounce both.
3. Export the two language codes once from [content.ts](../apps/web/src/lib/content.ts), derived
   from the loaded index. Components import those constants.
4. Apply `lang` to the smallest element containing only that language. A chip, a table cell, a
   `<span>` around the lemma. Do not wrap a whole card that contains both languages.
5. For `match_pairs`, check which side of each pair is which. The authored shape is
   `{ left, right }` and the compiler does not enforce which is Tagalog — read
   [schema.ts](../packages/content/src/schema.ts) and confirm before assuming.
6. For `dialogue`, mark the line text as Tagalog and each `translation` gloss as English; the
   `intro` is English scene-setting.
7. On mobile, React Native has no `lang` attribute. Check what the current React Native version
   exposes for language hints on `Text` and use it if present. If it is not available, record
   that in the pull request and keep the web change — a partial improvement that is documented is
   fine; a false claim is not.
8. Sanity-check against the speech fallback: the text you marked `tl` should be the same text
   [audio.ts](../apps/web/src/lib/audio.ts) sends to `fil-PH` speech synthesis. If they disagree,
   one of the two is wrong and you have found a real bug.

**Verification:** Group W and group M. Turn on a screen reader (Narrator, VoiceOver or NVDA) and
play one lesson of each exercise type, listening for a pronunciation change on the Tagalog. Open
the phrasebook and confirm lemma and translation are read differently. Inspect the DOM for a
`dialogue` exercise and confirm the glosses are *not* inside a Tagalog-marked element.

**Review trap / teach-back:** `lang` inherits. Explain what happens when you mark a container
that holds both languages, and why `translate_taps` cannot be handled with a single hard-coded
value.

---

# Mid-level stories

## WEB-07 — Generate social preview images at build time

**User story:** As a learner sharing Aral in a group chat, I want the link to unfurl into a real
preview card instead of a bare URL, so my friends can see what I am recommending.

**Current gap and learning goal:** The layout's metadata has a title and description and nothing
else — no `openGraph`, no `twitter`, no image. Pasting an Aral link anywhere produces a plain
URL. Learn Open Graph and Twitter card metadata, and image generation at the edge with the
framework's `ImageResponse`.

**Size and scope:** 1–2 days, web only. Depends on WEB-01 (per-route metadata) and reads better
after WEB-02 (a mark to put in the image). No CMS, no per-learner images, no dynamic
personalisation.

**Read first:** [layout.tsx](../apps/web/src/app/layout.tsx), whatever WEB-01 produced for route
metadata, [packages/ui/src/index.ts](../packages/ui/src/index.ts) for colours,
[verify-vercel-build.mjs](../scripts/verify-vercel-build.mjs) — image routes become traced
functions and this verifier has opinions about the trace.

**Acceptance criteria**

- A default social image exists for the site, 1200×630, in both the Open Graph and Twitter card
  metadata, with `alt` text.
- The course map, phrasebook and (optionally) a lesson route carry route-appropriate titles in
  their card metadata.
- Cards render correctly in at least two validators and in one real client (a messaging app or a
  social preview debugger).
- The image contains no learner data — no XP, no streak, no name, no email — and does not embed
  content that changes per request.
- The image route is either statically generated or cheaply cacheable; it must not add a
  meaningful cold-start cost to the API function.

**Implementation plan**

1. Decide static versus generated, and write down why. A single committed PNG is the cheapest
   correct answer and needs no runtime at all. Generation earns its keep only if you want the
   lesson or unit title in the image. Do the static one first; make generation a second commit.
2. If generating: use `ImageResponse` from `next/og` in an `opengraph-image` file under the app
   directory. Keep the JSX trivial — a background, the mark, one or two lines of text. The
   satori renderer supports a deliberately small subset of CSS; flexbox works, most other layout
   does not.
3. Fonts are the usual trap. Either use a font the renderer already has, or load a font file
   explicitly and pass it in. Do not assume the system font stack from
   [globals.css](../apps/web/src/app/globals.css) is available in the rendering environment.
4. Set `alt`, `size` and `contentType` exports alongside the image so the metadata is complete
   and accessible.
5. Add `openGraph` and `twitter` blocks to the layout metadata, and per-route overrides only
   where the title genuinely differs. Use `summary_large_image` for the Twitter card type.
6. Set `metadataBase` so relative image URLs resolve to absolute ones. Reuse the canonical origin
   value introduced by WEB-03 rather than adding a second configuration knob.
7. If a lesson-specific image is added, resolve the title through the course index only, and
   escape it — a title is authored content and goes into rendered output.
8. Re-run the packaging verifier afterwards. Image routes pull their own dependencies into the
   build; confirm the trace and the per-route JavaScript budget both still pass.

**Verification:** Group W and group B. Run the production build and fetch the image URL directly;
check dimensions and content type. Paste a deployed preview URL into a social preview debugger
and a messaging client. Confirm the card in light and dark preview surfaces.

**Rollout / review checkpoint:** No data, no migration. Rollback is deleting the image files and
the metadata blocks. Explain why a per-learner social image would be a privacy problem, and what
`metadataBase` fixes.

---

## WEB-08 — Add a statically rendered landing page for visitors

**User story:** As someone who has just heard about Aral, I want a page that explains what it is
and lets me start a lesson immediately, instead of landing in a course map that assumes I have
already decided.

**Current gap and learning goal:** `/` is the course map, and it is a client component that
cannot render anything before hydration. A first-time visitor — or a crawler — gets a blank
document, then a course map. There is no page that describes the product. Learn static rendering
and server components by building the app's first genuinely server-rendered route, plus
structured data.

**Size and scope:** 2–3 days, web only. Reads well after WEB-01, WEB-03 and WEB-05. This is the
gentle introduction to server components; **WEB-18** is the hard one.

**Read first:** [page.tsx](../apps/web/src/app/page.tsx) — note the `"use client"` and
`useProgress` usage; [progress.tsx](../apps/web/src/lib/progress.tsx) — note that
`ProgressProvider` wraps the whole app in the layout; [content.ts](../apps/web/src/lib/content.ts)
for the index import; [Header.tsx](../apps/web/src/components/Header.tsx).

**Acceptance criteria**

- A route exists whose full content is present in the server-rendered HTML, verifiable with
  view-source and with JavaScript disabled.
- It explains what Aral teaches, links to start learning, and states that no account is needed.
- Real course figures (track names, unit and lesson counts) come from the compiled index at build
  time, not hard-coded numbers that will rot.
- `Course`-flavoured JSON-LD structured data is embedded and validates in a structured-data
  testing tool.
- A returning learner is not forced through it: someone with existing progress reaches the course
  map without an extra click.
- The route ships materially less JavaScript than the course map. Quote the number.

**Implementation plan**

1. Choose the URL deliberately and write the reasoning down. Two options: put the landing page at
   `/` and move the course map to `/learn`, or add `/about`. Moving `/` is better product and
   worse blast radius — it changes every existing link, the manifest `start_url`, and the
   sitemap. Recommended first version: add the new route at its own path, and treat moving `/`
   as a follow-up decision.
2. Build the page as a **server component**: no `"use client"`, no hooks, no `useProgress`. If
   you find yourself needing progress state, you are building the course map again.
3. Read the course index at module scope for the figures. It is a build-time import
   ([content.ts](../apps/web/src/lib/content.ts)), so counting tiers and lessons costs nothing at
   request time — but do the counting in a small pure helper so it is testable.
4. Keep the whole route free of client components. If a piece of the page needs interactivity —
   the theme toggle, for example — import it as a small client island rather than converting the
   page.
5. Add JSON-LD in a `<script type="application/ld+json">` with `JSON.stringify` of a plain
   object. Do not template it as a string; a quote in a course title would break the document.
6. Handle the returning-learner path without hydration jank. The honest options are a small
   client island that redirects when local progress exists, or simply a prominent "Continue"
   link. Prefer the link: an automatic redirect that depends on `localStorage` cannot run on the
   server and will flash.
7. Verify the claim in the acceptance criteria by measuring, not asserting: compare the route's
   initial JavaScript in the build manifest against the course map's. Use whatever WEB-10 built
   if it has landed.
8. Add the route to the sitemap from WEB-03 and give it its own metadata from WEB-01.

**Verification:** Group W and group B. View source on the built route and confirm the copy is in
the HTML. Load with scripts disabled and confirm it is readable and navigable. Validate the
structured data. Record both routes' initial JavaScript sizes in the pull request.

**Rollout / review checkpoint:** No data. Rollback deletes the route. Explain the difference
between a server component and static rendering, and why `useProgress` cannot appear in this
file.

---

## WEB-09 — Code-split the exercise renderers

**User story:** As a learner opening a lesson on a phone, I want the lesson to start quickly
rather than downloading the code for every exercise type first.

**Current gap and learning goal:** [LessonPlayer.tsx](../apps/web/src/components/LessonPlayer.tsx)
statically imports all seven exercise views, so every lesson route ships all seven regardless of
which types the lesson uses. Most lessons use four or five. Learn dynamic imports, loading
boundaries around them, and how to measure whether a split actually helped.

**Size and scope:** 1–2 days, web only. Do WEB-10 first if you want a number to prove the
improvement; do WEB-04 first if you want a good loading state to reuse.

**Read first:** [LessonPlayer.tsx](../apps/web/src/components/LessonPlayer.tsx), every file in
[apps/web/src/components/exercises](../apps/web/src/components/exercises),
[session.ts](../packages/core/src/session.ts) for how the current exercise is selected,
[types.ts](../packages/core/src/types.ts) for the exercise union.

**Acceptance criteria**

- Each exercise view loads on demand; a lesson containing no `dialogue` exercise never downloads
  the dialogue renderer.
- The transition between exercises shows no visible gap on a normal connection, and a bounded,
  non-blank state on a slow one.
- Exercise state — the current answer, the retry queue, mistakes, combo — survives the boundary
  unchanged. Nothing re-mounts the session.
- Failure to load a chunk is handled: the learner sees a retry, not a broken lesson, and no
  completion event is emitted for a lesson that could not be played.
- The lesson route's initial JavaScript drops measurably. Quote before and after.

**Implementation plan**

1. Measure first. Record the lesson route's initial JavaScript and the individual view chunk
   sizes from the build manifest. If the seven views are collectively small relative to the
   route's 2.15 MB — most of which is the course index — say so and consider that WEB-18 is the
   change that actually matters. **Do not ship a split that saves nothing.**
2. Assuming it is worth doing: replace the static imports with `next/dynamic` per view. Keep the
   props contract identical so the switch statement does not change shape.
3. Decide about server-side rendering per view. These are interactive components inside a client
   route; `ssr: false` is likely correct and avoids a hydration mismatch, but say why in a
   comment.
4. Give each dynamic import a `loading` component — reuse WEB-04's skeleton sized to the
   exercise area. A `null` loading state makes the player flash empty between exercises.
5. Warm the next exercise's chunk. The session state machine knows what is coming; call the
   dynamic import's preload path when the current exercise is answered, so the next chunk is
   usually already there. Keep this best-effort and never await it in the answer handler.
6. Handle chunk-load failure explicitly. A deploy during a session invalidates hashed chunk URLs,
   and the existing [ContentLoadError](../apps/web/src/components/ContentLoadError.tsx) already
   handles the equivalent case for content — reuse its shape rather than inventing new copy.
7. Confirm the invariant that matters most: a completion event is emitted exactly once, from the
   same place as before. A remount caused by a boundary must not produce a second event.
8. Re-measure and put both numbers in the pull request.

**Verification:** Group W and group B. In devtools' network panel, open a lesson with four
exercise types and confirm only those chunks load. Throttle to slow 3G and step through a lesson
watching for blank frames. Simulate a failed chunk by blocking one request and confirm the retry
path. Complete a lesson and confirm exactly one completion event in the outbox.

**Rollout / review checkpoint:** No data. Rollback restores static imports. Explain why an
unmeasured code split is a guess, and how a chunk boundary could cause a duplicate completion if
state were owned in the wrong place.

---

## WEB-10 — Report a per-route JavaScript budget in CI

**User story:** As a reviewer, I want a pull request to tell me when it made a route heavier, so
a regression is caught before it ships rather than a quarter later.

**Current gap and learning goal:** [verify-vercel-build.mjs](../scripts/verify-vercel-build.mjs)
already enforces a 3 MB per-route ceiling and prints each route's size, but it only fails at the
ceiling and prints to a log nobody reads. There is no per-route breakdown, no comparison against
the previous run, and nothing surfaced in the pull request. Learn build-output analysis and
useful CI reporting.

**Size and scope:** 1–2 days, tooling only. No application code changes. Independent, and worth
doing before WEB-09 and WEB-18.

**Read first:** [verify-vercel-build.mjs](../scripts/verify-vercel-build.mjs) — especially how it
reads the app build manifest and sums unique chunks;
[finalize-vercel-trace.mjs](../scripts/finalize-vercel-trace.mjs);
[apps/web/package.json](../apps/web/package.json) build script;
[release-check.yml](../.github/workflows/release-check.yml);
[docs/PERFORMANCE.md](../docs/PERFORMANCE.md) for the measurement conventions already in use —
match them rather than inventing new ones.

**Acceptance criteria**

- The build emits a machine-readable report of every route's initial JavaScript, listing the
  chunks that contribute most.
- A committed baseline file records the current sizes; the build compares against it and fails
  when a route grows beyond a documented tolerance.
- Updating the baseline is a deliberate, reviewable commit, not an automatic side effect.
- The report appears in the CI job summary so a reviewer sees it without opening logs.
- Existing behaviour — the 3 MB ceiling, the trace assertions — is preserved exactly.

**Implementation plan**

1. Read the existing verifier closely. It already resolves routes and sums unique chunks; extend
   it rather than writing a second, subtly different measurement. Two disagreeing numbers are
   worse than one imperfect one. Note its route list is **hard-coded** — a new route (WEB-08's
   landing page, for instance) is silently unmeasured until someone adds it. Derive the list from
   the build manifest instead.
2. Emit a JSON report next to the build output: per route, total bytes, and the top few chunks
   with their sizes. Sizes are uncompressed — [docs/PERFORMANCE.md](../docs/PERFORMANCE.md) is
   explicit that these are not transfer sizes, and the report must say so too.
3. Add a committed baseline file. Store per-route byte counts and the content version, since a
   course rebuild legitimately changes the index size and therefore every route.
4. Compare with a tolerance that is both absolute and relative — for example, fail on more than
   5% *and* more than 50 KB growth — so noise does not fail builds and a real regression cannot
   hide under a percentage.
5. Make the failure message actionable: name the route, the delta, the chunks that grew, and the
   exact command to update the baseline.
6. Write the report as a Markdown table into the CI step summary. Keep the local output as it is
   today so nothing regresses for someone building on their own machine.
7. Do not fail the build on a *decrease*. Do print it — a route that shrank by 90% is worth
   celebrating in the pull request, and WEB-18 will want exactly that.
8. Document the workflow in [docs/PERFORMANCE.md](../docs/PERFORMANCE.md): what the numbers are,
   what they are not, and when to update the baseline.

**Verification:** Group B locally. Deliberately add a large import to one route, rebuild, and
confirm a clear failure naming that route and chunk. Remove it and confirm a pass. Push a branch
and confirm the summary table renders in the workflow run.

**Rollout / review checkpoint:** Tooling only; rollback is reverting the script and deleting the
baseline. Explain why an uncompressed byte count is still useful even though it is not what users
download, and why the baseline must be committed rather than fetched from the last build.

---

## WEB-11 — Add ETags and conditional requests for content

**User story:** As a learner opening the app for the fifth time today, I want it to check whether
the course changed rather than re-downloading files that did not.

**Current gap and learning goal:** Hashed content files are already `immutable` and never
re-fetched, which is correct. But the manifest and the unversioned bundle route carry **no
validator**: the static manifest is served `max-age=0, must-revalidate`, the API's manifest route
sets no cache header of its own, and the unversioned bundle is `max-age=0, must-revalidate`. Every
revalidation is therefore a full download — a 26.8 MB one on the mobile update path. Learn HTTP validators, conditional
requests, and how they compose with immutable caching.

**Size and scope:** 2–3 days, API and clients. No change to what content *is*, only how it is
transferred. Do not introduce a CDN, a cache library, or server-side response caching.

**Read first:** [routes/content.ts](../apps/api/src/routes/content.ts) — note `existsSync`,
`readFileSync` and `createReadStream` and the cache headers already set;
[next.config.mjs](../apps/web/next.config.mjs) headers block;
[embedded API handler](../apps/web/src/pages/api/[[...path]].ts) — the redirect path for large
content; [mobile content.ts](../apps/mobile/src/lib/content.ts) `refreshBundleIfNewer`;
[proxy-smoke.mjs](../scripts/proxy-smoke.mjs).

**Acceptance criteria**

- The manifest response carries a strong `ETag` derived from its bytes, and `Last-Modified`.
- A request with a matching `If-None-Match` returns `304` with no body and the same caching
  headers.
- The unversioned bundle route does the same, so an unchanged bundle is not re-sent.
- Versioned, content-hashed responses keep their existing `immutable` headers and are unaffected.
- Nothing private gains a validator: `/me` and `/sync` keep `no-store` and return no `ETag`.

**Implementation plan**

1. Establish which responses are worth a validator. Content-addressed files are already optimal —
   adding an ETag to an immutable response is noise. The candidates are exactly the two
   `must-revalidate` responses.
2. Compute the validator from content, not from metadata. A hash of the file bytes is stable
   across deploys and across the two hosting paths; an inode or a build timestamp is not, and the
   single-host and Vercel deployments would then disagree.
3. Cache the computed hash in memory keyed by path and mtime so a 26.8 MB file is not re-hashed
   per request. Bound the map — there are only a handful of these files, so a plain object with a
   comment is enough.
4. Handle `If-None-Match` before opening a stream. Return `304` with `ETag`, `Cache-Control` and
   `Last-Modified`, and no body. Weak comparison is the correct semantics for `If-None-Match`.
5. Also honour `If-Modified-Since` for clients that send it, but let `If-None-Match` win when
   both are present.
6. Check the Vercel path separately. Large content requests are 307-redirected to static assets
   by the [embedded handler](../apps/web/src/pages/api/[[...path]].ts), so the validator behaviour
   there is the platform's, not yours. Verify what actually happens and document it rather than
   assuming parity.
7. On mobile, `refreshBundleIfNewer` already compares versions before downloading, so a
   conditional request is a second line of defence, not the primary one. Add the header if it is
   cheap; do not restructure the update flow in this story.
8. Extend [proxy-smoke.mjs](../scripts/proxy-smoke.mjs): fetch the manifest, re-fetch with the
   returned `ETag`, assert `304` and an empty body. Add a negative case with a wrong ETag
   asserting `200`.

**Verification:** Group A and group W, plus the proxy smoke suite. With `curl -i`, fetch the
manifest, then repeat with `If-None-Match`. Confirm bytes saved in devtools across a reload.
Confirm `/me` still has no `ETag` and still says `no-store`.

**Rollout / review checkpoint:** No data. Rollback removes the header handling; clients that sent
conditional headers simply get `200`s again. Explain why a validator on a `no-store` response
would be a privacy problem, and why the ETag must be derived from content rather than mtime.

---

## WEB-12 — Handle rate limiting honestly with `Retry-After`

**User story:** As someone who mistyped their password a few times, I want to be told exactly how
long to wait, not a vague "try again later" that I will ignore and retry immediately.

**Current gap and learning goal:** The API applies a 300/minute global limit and a 10/minute auth
limit, and the rate-limit plugin sends a `retry-after` header. The web client throws away the
response headers — [api.ts](../apps/web/src/lib/api.ts) builds an `ApiError` from status and
message only — and [AuthForm.tsx](../apps/web/src/components/AuthForm.tsx) hard-codes "please
wait a minute". Learn to carry protocol information through an error boundary and present it
truthfully.

**Size and scope:** 2–3 days, web and a small API check. Do not change the limits themselves, and
do not add client-side request throttling — this story is about telling the truth, not about
avoiding the limit.

**Read first:** [api.ts](../apps/web/src/lib/api.ts) — the `request` helper and `ApiError`;
[AuthForm.tsx](../apps/web/src/components/AuthForm.tsx) — the current 429 branch;
[app.ts](../apps/api/src/app.ts) — the rate-limit registration and the per-route auth limit in
[routes/auth.ts](../apps/api/src/routes/auth.ts);
[progress.tsx](../apps/web/src/lib/progress.tsx) — the sync path, which can also be limited.

**Acceptance criteria**

- `ApiError` carries the parsed retry delay in seconds when the response provides one, and
  `undefined` when it does not.
- The auth form shows a real countdown and re-enables the submit button when it reaches zero;
  with no header it falls back to today's generic wording.
- A rate-limited `/sync` does not spin: the client waits at least the advertised delay before
  retrying, and says so.
- A malformed, absent, negative or absurd header value cannot produce a NaN countdown, a negative
  wait, or a wait of hours. Clamp it and say what the clamp is.
- The countdown is announced to assistive technology once, not on every tick.

**Implementation plan**

1. Confirm what the server actually sends before writing the client. Start the API, exceed the
   auth limit with a loop, and record the exact status, headers and body. Do not code against the
   plugin's documentation when the running server is one command away.
2. Extend `ApiError` with an optional `retryAfterSeconds`. Parse in the one place responses are
   handled — the `request` helper — so every caller benefits and nothing re-reads headers.
3. Handle both header forms. `Retry-After` may be a delay in seconds or an HTTP date; parse both,
   and treat anything unparseable as absent.
4. Clamp the result to a sane range — a floor of one second and a ceiling of a few minutes — and
   put the ceiling in a named constant with a comment. A hostile or misconfigured proxy must not
   be able to disable the form for an hour.
5. In the auth form, drive a countdown from a single interval, cleared on unmount and on success.
   Do not create one interval per render.
6. Keep the submit button disabled while the countdown runs, and give it an accessible name that
   includes the remaining time. Use one polite live region updated at a coarse interval — a live
   region ticking every second is unusable with a screen reader.
7. For sync, respect the delay in the retry scheduling rather than in the component. Note the
   overlap with **MID-19** if that story has landed, and extend its scheduler instead of adding a
   second one. Two independent retry timers is the failure mode to avoid.
8. Add focused tests for the parser: seconds, HTTP date, missing, empty, `-5`, `abc`, `1e9`.
   These are pure and belong in a small module, not in a component.

**Verification:** Group W and group A. Trip the auth limit deliberately and watch a real
countdown. Test with the header stripped by a proxy and confirm the fallback. Screen-reader check
the countdown announcement frequency. Run the parser unit tests.

**Rollout / review checkpoint:** No data, no schema. Rollback restores the hard-coded message.
Explain why the client must clamp a server-provided delay, and why the countdown must not be
announced every second.

---

## WEB-13 — Announce route changes and manage focus

**User story:** As a screen-reader user, I want to know which page I just moved to and start
reading from its beginning, instead of silently staying where I was.

**Current gap and learning goal:** Client-side navigation does not reload the document, so
assistive technology gets no page-change signal and focus stays on the link that was activated.
The app has a skip link and `id="main-content"` with `tabIndex={-1}` on route containers — good
foundations, unused for navigation. Learn the accessibility contract that single-page navigation
breaks and the standard way to restore it.

**Size and scope:** 2–3 days, web only. Independent. Do it before WEB-16 so the automated
accessibility checks have something to confirm.

**Read first:** [layout.tsx](../apps/web/src/app/layout.tsx) — the skip link;
[Header.tsx](../apps/web/src/components/Header.tsx) — the navigation links; each route's `<main
id="main-content" tabIndex={-1}>`; whatever WEB-01 produced, since the announcement should match
the document title.

**Acceptance criteria**

- After a client-side navigation, a screen reader announces the destination page once.
- Keyboard focus moves to the destination's main region, so the next Tab continues from the top
  of the new page rather than from the previous page's link.
- The announcement does not fire on the initial page load, which the browser already announces.
- Query- or filter-only changes within a page do not announce a navigation.
- Focus is never stolen mid-lesson: answering an exercise and moving to the next one is not a
  route change and must remain silent.

**Implementation plan**

1. Reproduce the problem first with a real screen reader and record what happens. This is a story
   where the "before" is invisible to a sighted developer, and the pull request needs the
   evidence.
2. Build one small client component mounted in the layout that observes the pathname. Keep it
   free of any other responsibility.
3. Maintain a single visually-hidden `aria-live="polite"` region. Announce the destination's
   title. Reuse the title from WEB-01 rather than maintaining a second map of route names — one
   source, or they will drift.
4. Skip the first render. Compare against a ref holding the previous pathname, initialised on
   mount, so the initial load produces no announcement.
5. Move focus to the destination's main element after render. Use a ref or `getElementById` on
   the existing `main-content` id; the elements already have `tabIndex={-1}`, which is exactly
   what makes them programmatically focusable without entering the tab order.
6. Only react to pathname changes, not search-parameter changes. The phrasebook and course
   browser change query state constantly; announcing those would be far worse than silence.
7. Confirm the lesson player is unaffected. Exercise transitions are component state, not
   navigation, and this component must not observe them.
8. Add a visually-hidden utility class in [globals.css](../apps/web/src/app/globals.css) if one
   does not already exist. Use the clip-based pattern, not `display: none`, which removes the
   region from the accessibility tree entirely.

**Verification:** Group W and group B. Navigate the full route set with NVDA or VoiceOver and
confirm exactly one announcement per navigation and none on load. Tab immediately after
navigating and confirm focus continues from the new main region. Change a phrasebook filter and
confirm silence. Play a lesson and confirm no announcements between exercises.

**Rollout / review checkpoint:** No data. Rollback removes the component. Explain why
`display: none` cannot be used for a live region and why the first render must be skipped.

---

## WEB-14 — Extract interface text and add a second UI language

**User story:** As a Spanish speaker who wants to learn Tagalog, I want Aral's buttons and
messages in Spanish, so the interface is not a second language barrier on top of the one I am
studying.

**Current gap and learning goal:** Every interface string is an English literal inside a
component. The specification's CON-04 constraint is explicit that the design must extend to other
base languages, and the content model already carries `baseLang`. The interface is the part that
cannot. Learn message extraction, locale negotiation and the difference between interface
language and content language.

**Size and scope:** 3–4 days, web plus a shared message location. **Scope it hard:** extract
strings and prove the mechanism with one additional locale covering the navigation, auth forms
and course map. Do **not** translate the whole app, do not add a translation-management platform,
and do not touch course content — the Tagalog stays Tagalog.

**Read first:** [SPEC.md](../SPEC.md) CON-04 and CNT-01;
[types.ts](../packages/core/src/types.ts) `baseLang`/`targetLang`;
[Header.tsx](../apps/web/src/components/Header.tsx),
[AuthForm.tsx](../apps/web/src/components/AuthForm.tsx),
[page.tsx](../apps/web/src/app/page.tsx); whatever WEB-06 established about content language.

**Acceptance criteria**

- Interface strings for the chosen scope come from a message catalogue keyed by a stable message
  id, not from literals in components.
- A second locale exists with real translations for that scope, and switching locales changes the
  interface without changing course content or progress.
- The document's `lang` reflects the interface locale; Tagalog content keeps its own marking from
  WEB-06.
- A missing translation falls back to English visibly in development and silently in production —
  never to a raw message id shown to a learner.
- Locale choice is a device preference. It emits no progress event and is not synchronised.

**Implementation plan**

1. Decide the mechanism before touching components, and justify it. The framework supports
   locale-segmented routing, but this app's routes are shallow and its content is one language
   pair; a plain catalogue plus a context provider is smaller, has no routing blast radius, and
   is honest about the scope. Recommended: catalogue plus provider. Write down why.
2. Define the message id convention — `namespace.thing.state` — and a single TypeScript type for
   the catalogue so a missing key is a compile error in the second locale, not a runtime hole.
3. Put catalogues in the web app, not in `packages/core`. Core is pure and shared with the server
   and mobile; interface copy is not domain logic. If mobile later wants them, promote them then.
4. Extract strings for the chosen scope only, one component at a time, one commit each. Leave a
   tracking note listing what remains — a half-extracted app with no inventory is worse than an
   un-extracted one.
5. Handle plurals and interpolation properly from the start. `{count} lessons` breaks in most
   languages. Use the platform's `Intl.PluralRules` rather than string concatenation, and format
   numbers and dates with `Intl` too — the statistics page has both.
6. Negotiate the initial locale from the stored preference first, then `navigator.languages`,
   then English. Store it under its own versioned key, guarded like every other browser-storage
   read in this codebase.
7. Set `<html lang>` from the active locale. Because it is a client preference and the layout is
   server-rendered, decide explicitly how the initial value is set — the existing pre-paint theme
   script in [layout.tsx](../apps/web/src/app/layout.tsx) is the precedent for this problem.
8. Add a locale switch to the header, and check the layout at 320px with a longer language name —
   translated strings are routinely 30% longer than English and this is where layouts break.

**Verification:** Group W. Switch locales and walk the covered scope. Delete a key from the second
catalogue and confirm the compile error. Force an unsupported browser locale and confirm the
English fallback. Check every covered screen at 320px in the longer language. Confirm no progress
event is emitted by switching.

**Rollout / review checkpoint:** No data or schema. Rollback removes the provider; extracted
strings still render through the English catalogue. Explain why interface language and content
language are different settings, and what breaks when a plural is built by concatenation.

---

## WEB-15 — Collect first-party errors and Core Web Vitals

**User story:** As the person operating Aral, I want to know when learners hit an error or a slow
page, so I find out from data rather than from someone giving up silently.

**Current gap and learning goal:** [error.tsx](../apps/web/src/app/error.tsx) renders a message
and drops the error. There is no client error reporting and no field performance data — the
project measures build artefacts thoroughly in
[docs/PERFORMANCE.md](../docs/PERFORMANCE.md) but has never measured a real page load. Learn the
web-vitals metrics, `sendBeacon`, sampling, and how to build telemetry that respects the
project's zero-third-party stance.

**Size and scope:** 3–4 days, web and API. **No third-party analytics vendor** — that is a
project constraint, not a preference. No user identifiers, no session replay, no page-view
funnel. Errors and vitals only.

**Read first:** [error.tsx](../apps/web/src/app/error.tsx),
[layout.tsx](../apps/web/src/app/layout.tsx),
[app.ts](../apps/api/src/app.ts) — the error handler, rate limiter and `onSend` header hook;
[sync-validation.ts](../apps/api/src/sync-validation.ts) as the model for strict, bounded input
validation of anything a client sends;
[schema.ts](../packages/db/src/schema.ts).

**Acceptance criteria**

- A bounded, validated endpoint accepts client error reports and web-vitals samples, rate-limited
  and requiring no authentication.
- Reports carry no personal data: no email, no user id, no tokens, no full URLs with query
  strings, no `localStorage` contents.
- Vitals are sampled at a configurable rate, default well below 100%, and sent with `sendBeacon`
  so they do not delay unload.
- Payload size, field lengths and array lengths are all bounded; oversized or malformed reports
  are rejected without a 500.
- Reporting failure is invisible to the learner and never triggers a second report.

**Implementation plan**

1. Write the data contract first, as a table: field, type, bound, why it is not personal data.
   Review that table with someone before writing code. This is the part of the story that can go
   badly wrong.
2. Decide storage. Two honest options: log lines only (no schema, greppable, ephemeral) or a
   small table. Recommended first version: **structured log lines**. It needs no migration, no
   retention policy and no deletion path, and it can be upgraded later. If you choose a table,
   WEB-25 must delete from it too.
3. Add the endpoint to the Fastify app with a strict Zod schema, modelled on
   [sync-validation.ts](../apps/api/src/sync-validation.ts). Give it its own tight rate limit —
   it is unauthenticated and world-reachable.
4. Sanitise on the server as well as the client. Strip query strings and hashes from any URL,
   truncate messages and stack traces to a fixed length, and drop unknown fields rather than
   storing them.
5. On the client, collect the standard metrics — LCP, CLS, INP, TTFB — with the small
   `web-vitals` library, or read the underlying Performance entries directly if you would rather
   not add a dependency. Justify the choice in the pull request.
6. Sample deterministically per page load, not per metric, so one visit's metrics are all present
   or all absent. A mix produces datasets that cannot be reasoned about.
7. Send with `navigator.sendBeacon`, falling back to `fetch` with `keepalive`. Send on
   `visibilitychange` to hidden, not on `unload` — `unload` is unreliable on mobile browsers.
8. Report errors from [error.tsx](../apps/web/src/app/error.tsx) and from a global
   `unhandledrejection` listener. Guard against loops: a failed report must never itself report.
   Cap total reports per page load.
9. Document what is collected, where it goes and how long it lives, in
   [docs/PERFORMANCE.md](../docs/PERFORMANCE.md). If Aral ever has a privacy policy, this is the
   section it links to.

**Verification:** Group W and group A. Throw a deliberate error in a production build and confirm
one report with no personal data. Confirm sampling by loading repeatedly with the rate set to 1
and to 0. Send oversized and malformed payloads with `curl` and confirm 4xx, not 5xx. Confirm the
rate limiter engages. Read a captured payload line by line against the contract table.

**Rollout / review checkpoint:** If a table is added, it needs a migration and a place in WEB-25's
deletion path. Rollback disables the client sender first, then removes the endpoint. Explain why
sampling must be per page load, and why a URL query string counts as personal data here.

---

## WEB-16 — Run automated accessibility checks over key routes

**User story:** As a reviewer, I want obvious accessibility regressions caught automatically, so
the manual checks in every story can focus on things a tool cannot see.

**Current gap and learning goal:** Accessibility is handled thoughtfully by hand — skip link,
focus styles, `role="alert"`, reduced motion — but nothing verifies it, so it degrades silently.
Learn what automated accessibility testing does and does not catch, and how to add a check that
does not become a source of ignored failures.

**Size and scope:** 2–3 days, tooling. Strongly complements WEB-23; if that story has landed,
build on its browser harness rather than starting a second one. **Do not** claim conformance
because a tool passed.

**Read first:** [globals.css](../apps/web/src/app/globals.css) — focus styles, reduced motion,
contrast tokens; [layout.tsx](../apps/web/src/app/layout.tsx);
[release-check.yml](../.github/workflows/release-check.yml);
[docs/TESTING.md](../docs/TESTING.md) — particularly the recorded decision not to add a component
test harness, which this story must engage with rather than ignore.

**Acceptance criteria**

- Automated rule checks run against the course map, phrasebook, statistics, login and one lesson,
  in a production build.
- Violations at serious and critical severity fail; a documented, dated allowlist covers known
  exceptions with a reason for each.
- Both light and dark themes are checked, because contrast differs between them.
- The report names the rule, the element and the fix, and appears in the CI summary.
- The suite runs in CI in a few minutes and does not need a database or an account.

**Implementation plan**

1. Justify the harness against the existing decision in
   [docs/TESTING.md](../docs/TESTING.md). That decision rejects a *component* test harness for
   asserting labels. This is a *page-level* audit in a real browser, which is a different thing —
   say so explicitly, or the reviewer is right to reject the story.
2. Start the production server, drive a headless browser to each route, inject the axe rules, and
   collect results. Keep it to one small script; do not build a page-object framework for five
   routes.
3. Get past the guest gate deliberately: all five target routes are reachable without an account,
   and a lesson can be started as a guest. That is why no database is needed — write it down so
   nobody adds one.
4. Run each route twice, toggling the theme by setting the same `data-theme` attribute the
   pre-paint script uses. Colour-contrast rules are the most common real finding and they differ
   per theme.
5. Fail only on serious and critical to start. Report moderate and minor without failing, so the
   suite is adoptable rather than immediately disabled.
6. Make the allowlist explicit: rule id, route, reason, date, owner. Review it in the pull
   request. An unexplained allowlist entry is how these suites die.
7. Fix what the first run finds, in the same branch, unless a finding is large enough to deserve
   its own story — in which case file it and allowlist it with a link.
8. Add a job to [release-check.yml](../.github/workflows/release-check.yml) after the web build.
   Upload the report as an artifact and write a summary table.
9. Write a short section in [docs/TESTING.md](../docs/TESTING.md) stating plainly what this
   catches (roughly a third of real issues) and that manual checks are still required.

**Verification:** Run locally against a production build. Introduce a deliberate violation — an
unlabelled button — and confirm a failure naming it. Remove it and confirm a pass. Confirm the
dark-theme run actually loads in dark by screenshotting one route.

**Rollout / review checkpoint:** Tooling only. Rollback removes the job. Explain what automated
checks cannot detect — focus order, announcement quality, whether a label is *meaningful* — and
why passing this suite is not a conformance claim.

---

## WEB-17 — Prefetch the next unit's content while idle

**User story:** As a learner finishing the last lesson of a unit, I want the next unit to open
immediately rather than waiting for a download I could have started a minute ago.

**Current gap and learning goal:** [content-loader.ts](../apps/web/src/lib/content-loader.ts)
fetches a unit only when a lesson in it is opened, and
[docs/PERFORMANCE.md](../docs/PERFORMANCE.md) records that bulk route prefetching was
deliberately disabled to avoid downloading the course. The middle ground — prefetching exactly
one likely-next payload when the browser is idle — is unexplored. Learn idle scheduling,
connection awareness and the discipline of speculative loading.

**Size and scope:** 2–3 days, web only. Depends on nothing, but read the loader's existing cache
bounds and shared-promise behaviour carefully before adding a caller.

**Read first:** [content-loader.ts](../apps/web/src/lib/content-loader.ts) — `loadUnit`, the
20-unit cache bound, the shared-promise map and the deliberate non-stickiness of failures;
[discovery.ts](../packages/core/src/discovery.ts) `findNextLesson`;
[page.tsx](../apps/web/src/app/page.tsx);
[docs/PERFORMANCE.md](../docs/PERFORMANCE.md) — the paragraph explaining why bulk prefetch was
removed. Do not undo that decision.

**Acceptance criteria**

- At most one unit payload is prefetched at a time, and only the unit containing the learner's
  next unlocked lesson.
- Prefetching happens during idle time and never delays a user-initiated load.
- It is skipped entirely when the browser reports a saving-data preference or a slow connection,
  and when the payload is already cached.
- A failed prefetch is silent, is not retried in a loop, and leaves no poisoned cache entry that
  would break the later real load.
- Opening a prefetched unit reuses the in-flight or completed request rather than starting a
  second one.

**Implementation plan**

1. Re-read why bulk prefetching was removed and state the difference in the pull request: this is
   one payload chosen by the domain, not every link on the page. If you cannot articulate that
   difference, do not ship the story.
2. Pick the target with `findNextLesson` from [discovery.ts](../packages/core/src/discovery.ts) —
   the same function the course map already uses to decide what to highlight. Do not invent a
   second definition of "next".
3. Schedule with `requestIdleCallback`, with a `setTimeout` fallback for browsers without it, and
   a generous timeout so it eventually runs on a busy page. Cancel on unmount.
4. Gate on connection quality: skip when `navigator.connection.saveData` is set or
   `effectiveType` indicates a slow connection. Treat a missing `connection` object as "unknown,
   proceed" and say why.
5. Reuse `loadUnit` rather than adding a second fetch path. Its shared-promise map already makes
   a later real load await the in-flight prefetch instead of duplicating it — that behaviour is
   the reason this story is small.
6. Respect the loader's 20-unit cache bound. A prefetch that evicts the unit the learner is
   currently in is a regression; check the eviction order before assuming it is safe.
7. Prefetch at most once per target. Keep a ref of the last attempted unit index and skip repeats,
   so a re-render or a progress tick cannot start a fetch storm.
8. Make failure genuinely silent: no error UI, no console noise on an expected offline case, and
   no retry. The existing non-sticky failure handling in the loader means the real load will try
   again on its own.
9. Do not prefetch during a lesson. The learner is mid-session; bandwidth belongs to their audio.

**Verification:** Group W and group B. In devtools, complete a unit and watch exactly one extra
payload request appear during idle. Open the next lesson and confirm no second request. Enable
data-saver and confirm no prefetch. Go offline, trigger the idle path, and confirm silence, then
come back online and confirm the real load still works.

**Rollout / review checkpoint:** No data. Rollback removes the scheduler call. Explain why
reusing `loadUnit` is what prevents a duplicate request, and why speculative loading needs a
connection gate that user-initiated loading does not.

---

# Senior stories

Each of these changes a boundary that already has correctness guarantees. Every one needs a
written argument for why the existing invariants still hold, and a rollback that does not lose
learner data.

## WEB-18 — Render the course map on the server

**User story:** As a learner on a mid-range phone, I want the course to appear quickly instead of
waiting for the browser to download and parse the entire course catalogue as JavaScript.

**Current gap and learning goal:** [content.ts](../apps/web/src/lib/content.ts) does
`import courseIndex from "@aral/content/web-index"` — the 1.85 MB index is compiled **into the
client bundle**, which is why every learning route ships roughly 2.15 MB of initial JavaScript.
The content was already split into per-unit payloads; the index was not. Learn the server/client
component boundary on a route that genuinely needs both: course structure is public and static,
learner progress is private and client-only.

**Size and scope:** 4–6 days, web only. Do **WEB-10 first** — this story's entire justification
is a number, and you need a trustworthy way to produce it. No change to progress, unlock rules,
lesson content or URLs.

**Read first:** [content.ts](../apps/web/src/lib/content.ts) and
[content-loader.ts](../apps/web/src/lib/content-loader.ts) — note the constructor builds a `Map`
over every one of the 11,397 lessons at import time;
[page.tsx](../apps/web/src/app/page.tsx) — `CourseMapPage`, `UnitList`, pagination and the
progress-driven overlays; [prepare-content.mjs](../apps/web/scripts/prepare-content.mjs) — note
`index.json` is **not** copied into `public/`, only the hashed payloads;
[web-assets.ts](../packages/content/src/web-assets.ts);
[progress.tsx](../apps/web/src/lib/progress.tsx);
[docs/PERFORMANCE.md](../docs/PERFORMANCE.md) — the previous refactor's method and honest caveats.

**Acceptance criteria**

- The course index is no longer part of any client JavaScript bundle. Prove it with the build
  manifest, not by inspection.
- The visible course structure — track names, unit titles, lesson titles and order for the
  requested page — is present in the server-rendered HTML.
- Progress-dependent state — completion ticks, locks, the current lesson, quest and heart
  displays — still renders correctly after hydration, with no flash of wrong state.
- Every existing behaviour survives: search, completion filters, pagination, track selection,
  placement, and the lesson-route lookups that use `findLesson`.
- Initial JavaScript for the learning routes drops by an order of magnitude. Quote the before and
  after from WEB-10's report.
- Nothing about unlocking, XP, quests or events changes. The reducer is untouched.

**Implementation plan**

1. Measure and write down the starting point per route, plus where the bytes are. Do this before
   any edit; it is the artefact that justifies the whole change.
2. Map every consumer of the imported index before moving it: the course map, the lesson route,
   the phrasebook, review assembly, `isLessonUnlocked`, and the loader constructor. Each needs a
   decision — server, client, or fetched.
3. Decide the transport for the index and justify it. Options: copy `index.json` into
   `public/_course/web/` and fetch it (simple, cacheable, but a 1.85 MB fetch on the client is
   only marginally better than a 1.85 MB bundle); or read it **on the server** and pass only the
   requested page's units as props. Recommended: the second — the client never needs 2,850 units
   to render twelve.
4. Split the route. A server component owns pagination, track selection and the slice of units to
   show, all read from search parameters. A client component receives that slice as props and
   owns interactivity, progress overlays and the details disclosure.
5. Move pagination and filters into the URL. This is required, not optional: a server component
   cannot read React state, and moving them to search parameters also makes the course map
   linkable and back-button-correct. Check for a collision with **US-01** and **US-03** in the
   other backlogs and reconcile before starting.
6. Handle search deliberately. Client-side search over 2,850 units requires the full index on the
   client, which is exactly what you removed. The honest first version is server-side filtering
   through a search parameter, with a debounced input. Say so; do not quietly ship a version that
   re-imports the index to make search work.
7. Fix the lesson route's lookup. `findLesson` currently walks the client-side index. On the
   server, resolve the lesson's unit from the index directly; the client then fetches only that
   unit's payload, exactly as it does today.
8. Review the loader's constructor cost. Building an 11,397-entry `Map` at import time is
   affordable on a laptop and less so on a low-end phone. If the client no longer holds the whole
   index, this map should shrink to the units in play — check it does.
9. Keep the progress overlay purely client-side, and keep hydration honest. The server does not
   know who the learner is; render the structure server-side and let progress paint in on
   hydration. Reserve the space so nothing shifts.
10. Re-measure. Put the table in the pull request and update
    [docs/PERFORMANCE.md](../docs/PERFORMANCE.md), following the conventions already there —
    uncompressed sizes, clearly labelled, no invented latency claims.

**Verification:** Groups W and B, plus WEB-10's report. Walk every course-map behaviour on the
production build: search, both filters, pagination, track switch, placement, continue, and a
lesson open from a deep page. Confirm no flash of "everything locked" on hydration. Confirm the
index string appears in no client chunk. Run the full [release checks](../.github/workflows/release-check.yml)
locally.

**Rollout / review checkpoint:** No data or schema change, but a large behavioural surface.
Rollback is reverting the branch — keep it a single revertable branch rather than a sequence of
partial merges. Explain why the server cannot render completion state, and why moving pagination
into the URL is a prerequisite rather than a bonus.

---

## WEB-19 — Add a Content-Security-Policy with per-request nonces

**User story:** As the operator, I want a script injected through any content or dependency path
to be refused by the browser, rather than relying on our own review to have caught it.

**Current gap and learning goal:** [next.config.mjs](../apps/web/next.config.mjs) sets `nosniff`,
`X-Frame-Options`, `Referrer-Policy` and `Permissions-Policy`, and Caddy adds HSTS on the
single-host path — but there is no CSP at all. The app also renders one deliberate inline script
(the pre-paint theme setter in [layout.tsx](../apps/web/src/app/layout.tsx)), which is exactly the
thing a strict policy blocks. Learn CSP construction, nonces, and the cost a nonce imposes on
static rendering.

**Size and scope:** 3–5 days, web plus deployment configuration. Ship **report-only first** and
enforce in a second change after real reports are clean. Do not add a reporting SaaS; reuse
WEB-15's first-party endpoint if it exists, otherwise start report-only with no endpoint and read
the browser console.

**Read first:** [next.config.mjs](../apps/web/next.config.mjs) headers block;
[layout.tsx](../apps/web/src/app/layout.tsx) inline theme script and its comment explaining why it
must run before paint; [Caddyfile](../deploy/Caddyfile);
[proxy-smoke.mjs](../scripts/proxy-smoke.mjs) header assertions;
[audio.ts](../apps/web/src/lib/audio.ts) — audio is loaded from the API origin, which the policy
must permit; [api.ts](../apps/web/src/lib/api.ts) — `API_URL` may be same-origin `/api` or a
separate host, and `connect-src` must cover both configurations.

**Acceptance criteria**

- A policy is delivered on every HTML response covering at least `default-src`, `script-src`,
  `style-src`, `img-src`, `media-src`, `connect-src`, `font-src`, `object-src 'none'`,
  `base-uri 'self'` and `frame-ancestors 'none'`.
- The inline theme script executes under the policy via a per-request nonce; the page still does
  not flash light before dark.
- Audio playback, speech synthesis, content fetches and API calls all work under the policy in
  both the same-origin and separate-API-host configurations.
- Report-only mode ships first and produces zero violations across every route before enforcement
  is enabled.
- `frame-ancestors 'none'` is present alongside the existing `X-Frame-Options`, and the existing
  headers are unchanged.

**Implementation plan**

1. Inventory every script, style, image, font, media and network origin the app actually uses.
   Include speech synthesis and the audio origin, and check both `NEXT_PUBLIC_API_URL`
   configurations — same-origin `/api` and a separate host — because `connect-src` differs.
2. Understand the cost before choosing the mechanism. A per-request nonce must be generated per
   request, which means the responses carrying it cannot be statically cached. That directly
   conflicts with WEB-08's static landing page and any static route. Decide and document: nonce
   everywhere, or hash-based `script-src` for the one known inline script and no nonce at all.
3. Recommended first version: **hash the inline theme script**. There is exactly one, its content
   is fixed at build time, and a `sha256-` source expression keeps every route statically
   renderable. Move to nonces only if inline content becomes dynamic.
4. If you do use nonces: generate them in middleware with `crypto.getRandomValues`, pass them
   through a request header, and read them in the layout. Never reuse a nonce across requests and
   never derive one from anything predictable.
5. Add the policy in the existing `headers()` block so it lives beside the other security
   headers. Start with `Content-Security-Policy-Report-Only`.
6. Expect the framework's own inline bootstrap and style injection to need accommodation.
   Resolve this by configuration and hashes, not by adding `'unsafe-inline'` to `script-src` —
   that would make the whole exercise decorative.
7. Wire `report-to`/`report-uri` at WEB-15's endpoint if it exists, with its own tight rate limit
   and bounded body. Violation reports are attacker-influenced input and get the same validation
   discipline as `/sync`.
8. Walk every route in report-only and drive every feature that touches the network: play audio,
   trigger speech fallback, load a unit, sync, log in, log out. Collect and fix violations until
   there are none.
9. Flip to enforcing in a separate commit, and add assertions to
   [proxy-smoke.mjs](../scripts/proxy-smoke.mjs) for the header's presence and for
   `frame-ancestors`.
10. Apply the same policy on both hosting paths. The Vercel path takes it from
    [next.config.mjs](../apps/web/next.config.mjs); confirm the [Caddyfile](../deploy/Caddyfile)
    does not need a parallel change and that neither path strips it.

**Verification:** Group W, group B, and the proxy smoke suite. Confirm zero console violations
across all routes in report-only. Try to inject a script through a URL parameter and confirm the
browser refuses it under enforcement. Verify the theme still applies before paint with the policy
on — this is the check most likely to fail. Test with a separate API host configured.

**Rollout / review checkpoint:** No data. Rollback is removing the header, which restores today's
behaviour exactly. Explain the trade-off between nonces and static rendering, and why
`'unsafe-inline'` in `script-src` would make the policy close to worthless.

---

## WEB-20 — Make the web app work offline with a service worker

**User story:** As a learner on a train, I want the lessons I have already opened to keep working
when the signal drops, the way they do on my phone's app.

**Current gap and learning goal:** Mobile is offline-first by design; the web app is online-only,
and [docs/PERFORMANCE.md](../docs/PERFORMANCE.md) states plainly that a complete offline web
curriculum is not promised. A service worker can close most of that gap for content already
visited, without promising the whole course. Learn service worker lifecycle, cache strategies per
resource class, and update safety.

**Size and scope:** 5–7 days, web only. Depends on WEB-02 for the manifest. **Scope the promise
carefully:** the app shell plus already-fetched content payloads. Do not attempt to precache
2,850 units, and do not make offline registration or offline sync work — the outbox already
queues, and that is the correct behaviour.

**Read first:** [content-loader.ts](../apps/web/src/lib/content-loader.ts) — payload URLs and
version checks; [next.config.mjs](../apps/web/next.config.mjs) — the immutable headers on
`/_course/web/`, which make those payloads ideal cache entries;
[prepare-content.mjs](../apps/web/scripts/prepare-content.mjs);
[progress-storage.ts](../apps/web/src/lib/progress-storage.ts) — the outbox that already survives
being offline; [ContentLoadError.tsx](../apps/web/src/components/ContentLoadError.tsx);
[docs/PERFORMANCE.md](../docs/PERFORMANCE.md) — the paragraph about an old tab referencing a hash
that no longer exists after a deployment. That failure mode gets worse with a service worker, and
this story owns it.

**Acceptance criteria**

- With the network off, previously visited routes load and previously opened units are playable.
- Progress made offline is queued and syncs on reconnection, exactly as it does today.
- API requests are **never** served from the service worker cache — `/me` and `/sync` responses
  must not be cached under any circumstance.
- A new deployment activates cleanly: the learner is offered a reload rather than being left on a
  stale shell that references deleted chunk URLs.
- An offline navigation to a never-visited route shows a designed offline page, not a browser
  error.
- The service worker can be disabled and fully unregistered by a documented procedure, and doing
  so returns the app to today's behaviour.

**Implementation plan**

1. Write the promise down first, in [docs/PERFORMANCE.md](../docs/PERFORMANCE.md): what works
   offline, what does not, and why. Everything below follows from that sentence, and support
   questions will be answered from it.
2. Classify every request and choose one strategy per class. App shell and build assets:
   cache-first, keyed by build id. `/_course/web/*` hashed payloads: cache-first and safe forever,
   because the filename changes when content changes. `/_course/manifest.json`:
   network-first. **API: never cached — pass through untouched.** Put this table in a comment at
   the top of the worker.
3. Write the worker by hand and keep it small, or use a well-established build-time generator.
   Either way you must be able to explain every cache entry; an opaque generated worker that
   caches something unexpected is the classic way this feature causes an incident.
4. Version the cache with the build id and delete every older cache in `activate`. A cache that
   outlives its build is how learners get a shell that requests chunks that no longer exist.
5. Guard the API path first and test it first. Write the pass-through and its test before writing
   any caching code, so a mistake later cannot silently cache an authenticated response.
6. Bound content caching: cap the number of cached unit payloads and evict least-recently-used.
   Two thousand eight hundred and fifty units is more than any reasonable origin storage quota,
   and hitting the quota fails in ways that are hard to debug.
7. Handle updates explicitly. On a new worker waiting, surface a small "a new version is ready —
   reload" affordance. Never call `skipWaiting` silently while a learner is mid-lesson; a shell
   swap under a running session is exactly the "freeze lesson content at entry" invariant being
   violated from the outside.
8. Add an offline fallback route and cache it during install. Reuse the tone of
   [ContentLoadError](../apps/web/src/components/ContentLoadError.tsx).
9. Register the worker after load, and only in production. A service worker in development will
   cost the next developer an afternoon.
10. Write the kill switch: a documented unregister path plus a no-op worker that can be deployed
    to evict a bad one. Do this **before** the first deployment, not after you need it.

**Verification:** Group W and group B. In a production build: visit two units, go offline, reload,
and play a cached lesson. Complete it offline, reconnect, confirm it syncs. Confirm in devtools
that no `/api/*` response is in any cache. Deploy a changed build, confirm the reload prompt and
that the old cache is deleted. Test the unregister procedure end to end. Fill the quota
deliberately and confirm graceful degradation.

**Rollout / review checkpoint:** No schema. Rollback requires the kill switch, because a released
service worker keeps running in browsers that already have it — this is the story's real risk and
the pull request must address it explicitly. Explain why `skipWaiting` mid-lesson is dangerous
and why hashed payloads are safe to cache forever while the manifest is not.

---

## WEB-21 — Move the web outbox to IndexedDB

**User story:** As a learner who worked through a long offline session, I want every completed
lesson to survive, rather than silently hitting a storage limit and losing the last ones.

**Current gap and learning goal:**
[progress-storage.ts](../apps/web/src/lib/progress-storage.ts) stores each unsynced event under
its own `localStorage` key — a deliberate choice, documented in the file, to stop two tabs
overwriting each other's outbox. `localStorage` is synchronous, string-only, and typically capped
around 5 MB per origin, and a write that exceeds the quota throws. Learn IndexedDB, storage
migration without data loss, and asynchronous persistence under a synchronous-looking API.

**Size and scope:** 4–6 days, web only. **Land WEB-22 first or in the same branch** — the current
cross-tab mechanism is the `storage` event, which IndexedDB does not fire. Moving storage without
replacing that signal breaks multi-tab behaviour, which has its own regression tests and history.

**Read first:** [progress-storage.ts](../apps/web/src/lib/progress-storage.ts) in full — the
key-per-event scheme, `migrateLegacy`, account scoping, the `isEvent` validator and the
memory-fallback path; [progress.tsx](../apps/web/src/lib/progress.tsx) — the `storage` listener,
generation counters and single-flight sync;
[progress-storage.test.ts](../apps/web/src/lib/progress-storage.test.ts) — the behaviour you must
preserve; [events.ts](../packages/core/src/events.ts) — how the baseline and outbox compose;
[storage.ts](../apps/mobile/src/lib/storage.ts) — the SQLite equivalent, which is a useful model.

**Acceptance criteria**

- Unsynced events and per-account baselines live in IndexedDB, scoped per account exactly as
  today, with guest scope separate.
- Existing `localStorage` data migrates on first load with no loss, and the migration is
  idempotent and safe if interrupted midway.
- Storage-unavailable behaviour is preserved: private-mode or blocked storage still lets the
  session run in memory and still raises the existing `storageError` signal.
- A large offline session — hundreds of events — persists without a quota failure, and an actual
  quota error surfaces as a handled state rather than an exception.
- Account A's data is never visible under account B or guest, before or after migration.
- Every existing progress-storage test still passes, adapted for asynchrony but not weakened.

**Implementation plan**

1. Write down the current contract as a list of invariants from the tests and the file's comments
   before touching anything. This story is a re-implementation behind a contract; if the contract
   is not written down first, it will not survive.
2. Design the object stores: one for events keyed by `[scope, id]`, one for baselines keyed by
   scope. Index events by scope so a scope read is a range query rather than a full scan.
3. Confront the asynchrony honestly. The current API is synchronous and
   [progress.tsx](../apps/web/src/lib/progress.tsx) calls it during render and in effects.
   Recommended shape: keep an in-memory mirror as the synchronous read path, hydrate it from
   IndexedDB once at startup, and make writes fire-and-forget with error handling. Do not
   scatter `await` through the provider.
4. Sequence writes per scope so an append cannot interleave with a sync commit. The existing code
   gets this from `localStorage` being synchronous; IndexedDB does not give it to you for free.
5. Write the migration as: read all legacy keys, write them into IndexedDB in one transaction,
   verify the count, and only then delete the legacy keys. Never delete before the verify.
   Interruption must leave a recoverable state — reuse the existing `migrateLegacy` naming and
   test pattern.
6. Handle the guest-to-account transition, which is the highest-risk path. Adopting an account
   moves guest progress; that logic must be preserved exactly, and re-verified after migration.
7. Wrap every operation in error handling that degrades to the in-memory mirror and raises the
   existing `storageError` flag. `ContentLoadError` already checks `storageError && pendingCount
   > 0` before offering a reload; that safety must keep working.
8. Keep the same validation. The `isEvent` guard exists because stored data is attacker- and
   corruption-reachable; IndexedDB stores structured objects rather than strings, which makes it
   tempting to skip validation. Do not.
9. Test quota explicitly. Write until the quota errors in a browser with a small quota and
   confirm the app degrades rather than throwing into a render.
10. Leave one release where both stores are read but only IndexedDB is written, so a rollback
    within that window loses nothing.

**Verification:** Group W. Migrate a populated `localStorage` profile and confirm event-for-event
equality. Interrupt the migration by closing the tab mid-way and reload. Run an offline session
of several hundred completions and confirm all sync. Switch accounts repeatedly and confirm
isolation. Test in a private window. Run the existing storage and sync tests.

**Rollout / review checkpoint:** This handles unsynced learner progress — the one thing in the web
app that cannot be re-derived from the server. Rollback must be planned before merge: the
dual-read window is what makes it possible. Explain why the migration verifies before deleting,
and why IndexedDB alone does not solve cross-tab coordination.

---

## WEB-22 — Coordinate tabs with BroadcastChannel and Web Locks

**User story:** As someone who keeps Aral open in two tabs, I want them to agree about who I am
and what I have completed, without one tab undoing the other's work.

**Current gap and learning goal:** [progress.tsx](../apps/web/src/lib/progress.tsx) coordinates
tabs through the `storage` event, plus a generation counter and a single-flight guard. It works —
it was built to fix real bugs, including a refresh race that logged people out — but it is
indirect: `storage` only fires in *other* tabs, only for `localStorage`, and carries no structure.
[docs/OPUS-DOC.md](../docs/OPUS-DOC.md) records that the cross-tab refresh case was explicitly not
fixed. Learn purpose-built cross-tab primitives: `BroadcastChannel` for messages and the Web Locks
API for mutual exclusion.

**Size and scope:** 4–5 days, web only. Prerequisite for WEB-21. Do not change the token-rotation
protocol on the server; the 60-second reuse grace in
[routes/auth.ts](../apps/api/src/routes/auth.ts) stays exactly as it is.

**Read first:** [progress.tsx](../apps/web/src/lib/progress.tsx) — `generationRef`,
`syncingRef`, `syncAgainRef`, the `storage` handler and the `active()` guard;
[progress-storage.ts](../apps/web/src/lib/progress-storage.ts);
[routes/auth.ts](../apps/api/src/routes/auth.ts) — the refresh grace window and
family revocation; [docs/TESTING.md](../docs/TESTING.md) — the refresh-race regression, which
originally logged out anyone with two tabs open;
[sync-worker.ts](../apps/mobile/src/lib/sync-worker.ts) — the single-writer model this story
brings to the web.

**Acceptance criteria**

- Only one tab performs a token refresh at a time; the others wait and then use the refreshed
  token rather than issuing their own refresh.
- Only one tab syncs at a time across the whole browser profile, not just within a tab.
- Logging in or out in one tab updates the others promptly and correctly, including the account
  identity used for storage scoping.
- Browsers without `BroadcastChannel` or Web Locks fall back to today's `storage`-event behaviour
  with no loss of correctness — only of promptness.
- The server-side reuse-detection grace is unchanged, and a concurrent-refresh 409 is still
  handled the way it is today.
- No new way exists for one account's data to reach another account's scope.

**Implementation plan**

1. Write out the current cross-tab state machine as a diagram: what each tab does on login,
   logout, token expiry, sync, and another tab's `storage` event. You cannot safely replace what
   you cannot draw.
2. Introduce a single channel with a versioned message envelope: type, account id, generation,
   timestamp. Treat every received message as untrusted input from another tab — validate it.
3. Replace the refresh race with a Web Lock. Acquire a named lock; inside it, re-read the stored
   tokens (another tab may have just rotated them) and refresh only if they are still stale. This
   is the check that turns a lock into a correct single-flight.
4. Keep the 409 handling. Even with a lock, a tab from a previous page load, a restored session,
   or a browser without locks can still present a rotated token; the server's grace window
   handles it and that path must stay tested.
5. Take a second lock around sync, so the existing in-tab single-flight becomes cross-tab. Keep
   `syncAgainRef`'s coalescing behaviour — events added while a sync runs must still be sent.
6. Broadcast account changes rather than inferring them from key writes. Keep the `storage`
   listener as the fallback path and make sure the two cannot both act on the same change — a
   message id or generation check prevents double handling.
7. Feature-detect both APIs at startup and choose the implementation once, behind one interface.
   Do not sprinkle `if (BroadcastChannel)` through the provider.
8. Preserve the generation guard everywhere. Every asynchronous boundary must still re-check that
   the account has not changed underneath it; locks and messages add coordination, not immunity.
9. Test with real tabs, not mocks alone. Two windows, deliberately expired tokens, and a logout
   in one while a sync runs in the other. Mocked tests catch the logic; only real tabs catch the
   ordering.

**Verification:** Group W. Open two tabs, expire the access token, and confirm exactly one refresh
request in the network panels combined. Log out in one tab and confirm the other reflects it
without showing the previous account's progress. Queue events in both and confirm one syncs at a
time and nothing is lost. Repeat in a browser with the APIs disabled to exercise the fallback.
Re-run the refresh-race checks in [scripts/smoke.mjs](../scripts/smoke.mjs).

**Rollout / review checkpoint:** No schema. Rollback restores the `storage`-only path, which is
why it must remain a working fallback rather than dead code. Explain why re-reading tokens
*inside* the lock is the part that makes it correct, and why the server's grace window is still
needed even after this lands.

---

## WEB-23 — Add end-to-end browser tests to CI

**User story:** As a maintainer, I want the flows that lose learner progress when they break —
guest play, registration, sync, logout — verified in a real browser on every change.

**Current gap and learning goal:** [docs/TESTING.md](../docs/TESTING.md) records a deliberate
decision not to add a component-test harness, and it is a good decision. But it leaves a real gap:
the highest-consequence flows in the app are cross-layer and browser-dependent, and today they are
verified by a human following a checklist in [docs/APP_IMPROVEMENTS.md](../docs/APP_IMPROVEMENTS.md).
CI already runs production containers, a real database and HTTPS. Learn end-to-end testing that
stays valuable instead of becoming a flaky tax.

**Size and scope:** 4–6 days, tooling. **Five to eight tests, not fifty.** Every test must
correspond to a failure that has actually happened or would lose data. No visual regression, no
page-object framework, no testing of content correctness.

**Read first:** [release-check.yml](../.github/workflows/release-check.yml) — the containers,
database and HTTPS already available; [scripts/smoke.mjs](../scripts/smoke.mjs) — the 39 API-level
checks, so you do not duplicate them; [docs/TESTING.md](../docs/TESTING.md) — the decision you are
amending; [docs/APP_IMPROVEMENTS.md](../docs/APP_IMPROVEMENTS.md) and
[docs/RELEASE_REVIEW.md](../docs/RELEASE_REVIEW.md) — the manual checklists, which are the
specification for what to automate; [progress.tsx](../apps/web/src/lib/progress.tsx).

**Acceptance criteria**

- A browser suite runs against the production containers in CI and fails the build on regression.
- Covered flows, at minimum: guest completes a lesson and progress survives a reload; guest
  registers and the guest progress is adopted; a signed-in completion reaches the database;
  logout isolates the previous account's progress; an offline completion syncs on reconnection.
- Each test asserts observable outcomes — text a learner sees, a row in the database — not
  internal implementation details.
- The suite is deterministic: no fixed sleeps, no shared mutable account between tests, no
  ordering dependency.
- Failures produce a trace or screenshot artifact good enough to diagnose without re-running
  locally.
- Total runtime stays within a few minutes and does not extend the workflow's existing timeout.

**Implementation plan**

1. Amend [docs/TESTING.md](../docs/TESTING.md) in the same branch. State what changed in the
   reasoning: component tests assert labels, these assert data survival. Leave the original
   decision visible rather than silently overwriting it.
2. Pick the flows from the existing manual checklists — those documents are already the list of
   what matters, written by someone who did the checks by hand.
3. Add the runner to the web app with its browsers pinned. Pin the browser version explicitly:
   an unpinned browser update is the most common cause of a suddenly red suite.
4. Reuse the CI stack that already exists. The workflow starts production containers behind
   Caddy with a local CA, and provides a test database; point the suite at that rather than
   building a second environment.
5. Give each test its own account with a unique email, created through the real registration flow,
   and never reuse an account between tests. [scripts/smoke.mjs](../scripts/smoke.mjs) already
   demonstrates the throwaway-user pattern.
6. Wait on state, never on time. Wait for the completion text, the network response, or the row —
   `waitForTimeout` is how these suites become flaky and then get disabled.
7. Test offline with the browser's network emulation: complete a lesson offline, confirm it is
   queued, restore the network, confirm it syncs and survives a reload.
8. For the "reaches the database" assertion, query the test database directly rather than
   trusting the UI. That is the assertion that catches a broken sync path.
9. Add a CI job after the containers are healthy. Upload traces on failure. Keep it a separate
   job so its failures are distinguishable from unit-test failures at a glance.
10. Write a short section on how to run and debug the suite locally, including the CA certificate
    setup the workflow already documents.

**Verification:** Run locally against the production containers. Break something deliberately —
disable the outbox flush — and confirm the relevant test fails with a useful artifact. Run the
suite ten times and confirm ten passes; if it is not deterministic, fix it before merging rather
than adding a retry.

**Rollout / review checkpoint:** Tooling only. Rollback removes the job. Explain the difference
between a test that asserts a learner's data survived and one that asserts a button says "Next",
and why a retry setting is a way of hiding a real bug.

---

## WEB-24 — Let a learner reset a forgotten password

**User story:** As someone who forgot their password, I want to prove I own my email address and
set a new one, instead of losing my streak and starting over.

**Current gap and learning goal:** There is no password reset. [routes/auth.ts](../apps/api/src/routes/auth.ts)
has register, login, refresh and logout; a learner who forgets their password is locked out
permanently, and their progress with them. Learn secure token issuance, resistance to account
enumeration, and how a credential change must interact with existing sessions.

**Size and scope:** 5–7 days across API, schema and web. **Depends on an email delivery
decision** — see step 1; do not start the code until that is settled. No account recovery by
support, no security questions, no SMS.

**Read first:** [routes/auth.ts](../apps/api/src/routes/auth.ts) — the refresh-token family model,
rate limits and transaction patterns; [auth.ts](../apps/api/src/auth.ts) — `hashToken`,
`newRefreshToken`, argon2 helpers; [schema.ts](../packages/db/src/schema.ts) — how
`refresh_tokens` stores only hashes, with families and cascade deletes;
[env.ts](../apps/api/src/env.ts) — how configuration is validated at startup;
[AuthForm.tsx](../apps/web/src/components/AuthForm.tsx); [SPEC.md](../SPEC.md) CON-02 on near-zero
recurring cost.

**Acceptance criteria**

- Requesting a reset for any syntactically valid email returns the same response and takes
  comparable time whether or not the account exists.
- The token is high-entropy, stored only as a hash, single-use, short-lived (an hour or less) and
  bound to one account.
- Completing a reset changes the password hash **and revokes every refresh-token family** for
  that account, so a session held by whoever knew the old password ends immediately.
- The request and completion endpoints are rate-limited per address and per account, more tightly
  than the existing auth limit.
- Reset links and tokens never appear in logs, error messages, analytics or referrer headers.
- With email delivery unconfigured, the API starts and the feature is cleanly disabled rather than
  half-working.

**Implementation plan**

1. Settle delivery first, and write it in [docs/RELEASE.md](../docs/RELEASE.md) and
   [docs/VERCEL.md](../docs/VERCEL.md). The project's CON-02 constraint targets near-zero
   recurring cost; transactional email providers have workable free tiers, but a domain and
   sender authentication (SPF, DKIM, DMARC) are unavoidable or the mail lands in spam. **This is
   a project decision, not a coding task.**
2. Define a mailer interface with two implementations: a real transport, and a development
   transport that writes the message to the log. All the code below is written against the
   interface; the dev transport makes the whole flow testable with no provider.
3. Add a `password_reset_tokens` table: id, user id with cascade delete, token hash, expiry,
   created-at, used-at. Store **only** the hash — mirror how `refresh_tokens` already does it.
   Generate and review the migration, then run it against a disposable database.
4. Build the request endpoint to be enumeration-resistant. Always return the same 202 and the same
   message. Do the same amount of work in both branches, or the timing itself becomes the oracle.
5. Generate the token with `randomBytes` at the same strength as refresh tokens, hash with
   SHA-256 as `hashToken` already does, and give it a short expiry. Invalidate any previous
   outstanding token for that account when issuing a new one.
6. Build the completion endpoint inside one transaction: verify the hash, check expiry and
   unused, take the same `FOR NO KEY UPDATE` user lock the refresh path uses, write the new argon2
   hash, mark the token used, and delete every refresh token for the user. All of it commits
   together or none of it does.
7. Enforce the same password policy as registration — reuse the existing schema rather than
   writing a second one that can drift.
8. Add rate limits on both endpoints, tighter than the 10/minute auth limit, keyed by address and
   by account. Password reset is a spam and enumeration vector.
9. Build the web pages: a request form linked from the login page, and a completion page reading
   the token from the URL. Set an appropriate referrer policy on the completion page so the token
   cannot leak through an outbound link, and clear it from the URL after use.
10. Audit for leaks before merge: grep the diff for anywhere the raw token could reach a log line,
    an error message, a telemetry payload from WEB-15, or a redirect URL.
11. Extend [scripts/smoke.mjs](../scripts/smoke.mjs): request a reset, read the token from the dev
    transport, complete it, confirm the old password fails, the new one works, and a previously
    issued refresh token is rejected.

**Verification:** Groups A, D and W, plus the smoke suite with a disposable database. Test:
unknown email returns the same response; expired token rejected; reused token rejected; token for
account A cannot reset account B; existing sessions are terminated after a reset; both rate limits
engage. Confirm the API starts cleanly with delivery unconfigured.

**Rollout / review checkpoint:** Adds a table and a migration; deploy the migration before the
code. Rollback disables the endpoints — leave the table, since dropping it during an incident
loses nothing but is irreversible. Explain why the token is stored hashed even though it lives an
hour, and why a reset must revoke sessions.

---

## WEB-25 — Let a learner delete their account and export their data

**User story:** As a learner who is done with Aral, I want to take my progress with me and then
delete my account for good, without emailing anyone to ask.

**Current gap and learning goal:** There is no way to delete an account or export data.
`refresh_tokens` and `progress_events` already cascade from `users`
([schema.ts](../packages/db/src/schema.ts)), so the database half is nearly free — the hard parts
are confirmation, session teardown, local cleanup and honesty about what is actually deleted.
Learn to build a destructive operation that cannot fire by accident and cannot half-complete.

**Size and scope:** 4–6 days across API and web. Related to **MID-18** (troubleshooting report)
and **US-22** (progress summary) — reuse their serialization approach if either has landed rather
than writing a third one. Not a compliance programme; a working, honest export and delete.

**Read first:** [schema.ts](../packages/db/src/schema.ts) — the cascade rules;
[routes/me.ts](../apps/api/src/routes/me.ts) — the existing authenticated profile endpoints;
[progress.ts](../apps/api/src/progress.ts) — how the event stream is read;
[routes/auth.ts](../apps/api/src/routes/auth.ts) — password verification and family revocation;
[progress-storage.ts](../apps/web/src/lib/progress-storage.ts) — account-scoped local data, which
is **not** in the database and must be cleared too.

**Acceptance criteria**

- An authenticated learner can download a complete export of their own data as JSON: profile,
  every progress event, and derived progress.
- The export contains no password hash, no token, no other account's data, and no internal
  database identifiers beyond the learner's own.
- Deletion requires re-entering the password and typing a confirmation phrase, and states plainly
  and specifically what will be removed.
- Deletion removes the user row, all progress events and all refresh tokens, in one transaction;
  afterwards every token 401s and the email can be registered again.
- Local browser data for that account — outbox, baseline, auth, preferences — is cleared on the
  device that performed the deletion; guest and other-account data are untouched.
- Both endpoints are rate-limited, and neither can be triggered by a link, an image, or a GET.

**Implementation plan**

1. Enumerate every store holding data for one account, and write the list into the pull request:
   `users`, `progress_events`, `refresh_tokens`, any table WEB-15 added, and the browser's
   `aral.*` keys. A deletion feature that misses a store is worse than none, because it makes a
   promise it does not keep.
2. Build the export first — it is read-only and it forces the inventory. `GET /me/export` behind
   the existing `requireAuth`, returning an explicit **allowlist** of fields. Never serialize a
   database row directly; a later column would silently join the export.
3. Include the raw event stream, not just the derived state. Events are the learner's actual data;
   derived progress is a convenience. Add a schema version and an export timestamp.
4. Stream or paginate if the stream is large. A learner with thousands of events should not
   produce a response that has to be fully materialised in memory.
5. Build deletion as `DELETE /me` requiring the current password in the body — re-authentication,
   not just a valid access token, because an access token may have been left on a shared machine.
6. Do the deletion in one transaction, taking the same user lock the refresh path uses, so a
   concurrent refresh cannot recreate a token family for a user being deleted. Rely on the
   existing cascades but assert the resulting counts rather than assuming.
7. Consider whether an immediate delete or a grace period is right. A grace period needs a
   scheduled job the project does not have; immediate deletion needs no infrastructure and is
   easier to explain. Recommended: immediate, with the export offered first in the flow.
8. Build the web flow as a deliberate sequence: explain what is deleted, offer the export,
   require the password and a typed confirmation phrase, then delete. Never a single button.
9. On success, clear that account's local scope through the existing storage API — not
   `localStorage.clear()`, which would take out guest progress and other accounts — then navigate
   to a confirmation page.
10. Handle the offline-with-queued-events case honestly: warn that unsynced progress on this
    device will be discarded, and let the learner sync first.
11. Extend [scripts/smoke.mjs](../scripts/smoke.mjs): register, generate progress, export and
    check the shape, delete, confirm 401s afterwards, and confirm the email can register again.

**Verification:** Groups A, W and D with a disposable database. Verify by direct query that no row
for the account remains in any table. Confirm a wrong password is rejected. Confirm account B is
untouched by account A's deletion. Confirm guest progress survives on the same browser. Read one
export line by line and confirm no hash, no token, no foreign identifier.

**Rollout / review checkpoint:** This is irreversible by design, which makes the confirmation flow
part of the feature rather than polish. Ship the export first and let it soak before enabling
deletion. Rollback disables the delete endpoint; nothing already deleted comes back. Explain why
re-authentication is required when a valid access token is already present, and why
`localStorage.clear()` would be a bug here.

---

## Appendix — coverage map

What each story teaches, so a reviewer can see the backlog is a curriculum rather than a list.

| Web-platform topic | Stories |
| --- | --- |
| Document semantics and metadata | WEB-01, WEB-02, WEB-06 |
| Search-engine and social surfaces | WEB-03, WEB-07, WEB-08 |
| Progressive enhancement | WEB-05, WEB-08 |
| Rendering strategy (server, static, client) | WEB-08, WEB-18 |
| Loading states and perceived performance | WEB-04, WEB-09, WEB-17 |
| Bundle size and build analysis | WEB-09, WEB-10, WEB-18 |
| HTTP caching and validators | WEB-11, WEB-17, WEB-20 |
| Protocol-correct client behaviour | WEB-12, WEB-11 |
| Accessibility | WEB-04, WEB-06, WEB-13, WEB-16 |
| Internationalization | WEB-06, WEB-14 |
| Observability and field measurement | WEB-10, WEB-15 |
| Browser security model | WEB-19, WEB-24, WEB-25 |
| Offline and service workers | WEB-20 |
| Client storage and migration | WEB-21 |
| Concurrency across tabs | WEB-22, WEB-21 |
| Testing strategy | WEB-16, WEB-23 |
| Authentication lifecycle | WEB-24, WEB-22 |
| Privacy and data ownership | WEB-15, WEB-25 |

**Dependencies worth respecting:** WEB-10 before WEB-09 and WEB-18. WEB-22 before WEB-21.
WEB-02 before WEB-20. WEB-01 before WEB-07 and WEB-13. Everything else is independent.

**Deliberately excluded**, with reasons, so nobody assumes they were forgotten:

- **Web push notifications for streak reminders.** Genuinely missing and genuinely wanted
  ([SPEC.md](../SPEC.md) M5), but it needs WEB-20's service worker plus a server-side scheduler
  the project does not have. File it after WEB-20 lands.
- **Email verification at registration.** Blocked on the same email-delivery decision as WEB-24;
  do that story first and reuse its mailer.
- **A third-party analytics or error vendor.** Excluded by the project's cost and privacy stance.
  WEB-15 is the first-party answer.
- **Automated dependency updates.** Worth doing, but it is repository automation rather than web
  engineering, and it belongs with the release tooling.
- **Visual regression testing.** Not until WEB-23 has proven a stable browser harness; adding it
  first produces noise, not signal.
