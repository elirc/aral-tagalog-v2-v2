# Content lane — round 2 review and expansion plan

Scope: `packages/content/**` on `improve/round-2` (HEAD 7db8d63). Course v8: 2,850 units (114 hand-authored, 2,736 generated), 11,397 lessons, 102,550 exercises. Reviewer: model-driven; every linguistic judgment below carries a confidence mark (**H**igh / **M**edium / **L**ow). No repo file other than this one was touched. No `content:build`, `content:generate` or `review` was run against the repo.

**Baseline for id-stability checks (copied before anything else):**
`C:/Users/E/AppData/Local/Temp/claude/c--Users-E-Desktop-tagalog/c3f5d6f2-a476-4618-8e95-5ffe5ac4c81d/scratchpad/baseline-sync_catalog-v8.json` (v8, 11,397 lessons, 102,550 exercises; a second copy `sync_catalog.baseline.json` sits beside it, and `baseline-web-index-v8.json` is the 1.85 MB `dist/web/index.json`).

---

## 1. Linguistic findings

### 1.1 Method and sample size

- **Stratified sample: 84 exercises** = 4 tiers × 7 exercise types × 3, drawn from 160 randomly chosen generated units (40 per tier) by `scan.mjs` (scratch, seed `review-sample-1`). Every item was read in full (prompt, answer, accept, distractors/options, translation).
- **Course-wide regex counts** over all 2,736 generated files (98,496 exercises) for every template-level defect the sample or the code reading surfaced, so each finding carries its true scale, not just a sample rate.
- The whole generator (`lexicon.mjs`, `grammar.mjs`, `makers.mjs`, `context.mjs`, `build.mjs`, four `focus-*.mjs`, `review.mjs`, `proofread.mjs`, `generate.mjs`) was read line by line; each error is traced to the maker/lexicon line that emits it.

### 1.2 Error rate (hard defects = a fluent speaker would mark it wrong or would never say it)

| Tier | Sampled | Hard defects | Rate | Of which grammar | semantic nonsense | English gloss | item design / lexicon |
|---|---:|---:|---:|---:|---:|---:|---:|
| Foundation | 21 | 5 | 24% | 0 | 2 | 0 | 3 |
| Everyday | 21 | 7 | 33% | 1 | 3 | 2 | 1 |
| Conversational | 21 | 8 | 38% | 3 | 3 | 1 | 1 |
| Mastery | 21 | 7 | 33% | 2 | 5 | 0 | 0 |
| **All** | **84** | **27** | **32%** | 6 | 13 | 3 | 5 |

By type (hard defects / 12 sampled): translate 3, choice 1, fill_blank 7, match 3, listen 5, arrange 6, dialogue 4. Fill/arrange/listen carry full sentences and so inherit every sentence-level defect; `choice` is safest because `exChoiceWord` only drills single glosses.

Two things the numbers do **not** say: (a) verb morphology is clean — 0 wrong aspect forms in 84 items and none found by grep; the hand-authored paradigm in `lexicon.mjs` holds; (b) the dominant failure is not grammar but **semantic incoherence from random slot filling** (13/27): random verb × random theme object × random place × random second clause.

### 1.3 Sampled sentences (defects only; ✓ items omitted for space, all 84 are in `scratch/scan-out.txt`)

Foundation
- `May mahal na sulat kami.` — "We have an expensive letter." Grammatical, nonsense pairing (describing maker 3 picks any theme noun × any fitting adjective). **M**
- `Gusto ko ng alon.` — "I want a wave." (`wants` picks `alon`, a `noObj` thing; `ctx.pick` ignores `noObj`). **H**
- `Ito ___ kalamansi.` options `ay / ang / ng`, keyed `ay` — `Ito ang kalamansi` is also correct Tagalog ("This is the calamansi"). Ambiguous item, 53 lines / 39 files. Same shape `Si Ana ___ kampeon` (71 lines / 40 files): `Si Ana ang kampeon` is correct. **H**
- `"almusalan" means… Dining area` — not a standard word for dining area (`silid-kainan`/`kainan`). Lexicon entry `n("almusalan", "dining area", "chores", "place")`. **M**
- `May kandila si Dado` appears as the `arrange` answer twice in one unit (l1-ex7 and l4-ex6): the 26-sentence pool wraps (68 units have a duplicated arrange sentence; 54 units repeat one sentence >2 times as prompt/answer). **H**

Everyday
- `Gaano ___ ka tumatakbo?` (answer `kadalas`) — enclitic order: must be `Gaano ka kadalas tumatakbo?`. `focus-everyday.mjs` frequency `qa`, 182 dialogue lines. **H**
- `Pumupunta ako sa parke sa ngayon.` glossed "right now" — `sa ngayon` means "for now / at present", not "right now"; with a progressive it is unnatural. TIMES entry `{ tl: "sa ngayon", en: "right now" }`, 768 lines. **M**
- `Naghahanap ako ng lababo sa bahay tuwing Lunes.` — "I look for a sink at the house every Monday." Incoherent (habit × random object). **H**
- `Bumaba ako sa handaan kasama si Jun.` — "I went down at the feast with Jun." `baba` + arbitrary place. **H**
- match `bibili=buy, naglaba=do the laundry, naglilinis=clean` and `kumukuha=getting, bumibili=buy, kumuha=got` — `baQuestion` glosses every form with `verb.en.base`, so one match pair set mixes aspect-marked and bare glosses; learner sees `bumibili=buy` next to `kumuha=got`. `makers.mjs:197`. **H**
- `Nagbihis ako sa parke kaninang umaga.` — got dressed in the park. **M** (odd, not wrong)

Conversational
- `Magdasal ka po sa bangko!` — `ka` + `po` register clash (should be `Magdasal po kayo…`) and praying at the bank. `command(..., polite:true)` builds `[imp, "ka", "po"]`; 1,440 lines / 89 files. **H** (the v7 hand review already removed this mix from hand units)
- `Sobrang bago ng lambat.` / `Sobrang magulo ng alon` / (course-wide) `Sobrang masarap ng isda` — `sobrang` + full adjective + `ng` is ungrammatical; it is either `Sobrang sarap ng isda` (root + ng) or `Sobrang masarap ang isda`. describing-people maker 2 **and** its `qa`; 567 lines / 88 files. **H**
- `Ang hal ng ubas!` — `adj.tl.replace(/^ma/,"")` strips `ma` from `mahal`; also `Ang rumi ng himig` / `kasingrumi` (root of `marumi` is `dumi`). 7 + 49 lines. **H**
- `Nagluto ka ng keyk dahil tumulong ka.` / `Tumawa ka kaya tumayo ka.` — because/so with two unrelated random actions. **H**
- match `ringtone=ringtone` — identity pair (930 identity pairs course-wide; `exMatch` has no loanword filter, `exChoiceWord` does). **H**
- arrange prompt `May you look for a belongings?` — `enNP` puts `a` before plural-only `gamit` ("belongings"). **H**
- dialogue answer `Bababa ako bukas.` — "I will go down tomorrow": `baba` with no place/vehicle is not a sentence anyone says. **M**

Mastery
- `Pumipili siya ng mapa pa rin.` — `pa rin` is enclitic: `Pumipili pa rin siya ng mapa.` concession maker 2 appends `pa rin` after the object; 117 lines / 26 files. **H**
- `Nagbukas ang marami sa paaralan kahapon.` — "Many people opened at the school": `bukas` needs an object and `Marami ang nag-X` is the natural order; news-register maker 3; 305 lines / 29 files. **H**
- `Naglinis kami ng piso. Pagkatapos, bumili kami ng pitaka.` / `Noong isang taon, bumili ako ng pera sa tindahan` — cleaned a peso, bought money. `bili`/`linis` accept any `thing`; 684 lines / 263 files for the buy-nonsense class alone. **H**
- `Ayon sa ulat, nagbihis sila sa ospital.` — news register reporting that they got dressed at the hospital. **H**
- `Nagluto siya ng kalabasa pero hindi siya nagbihis.` — contrast with no contrast. **M**
- `Nagluto kami ng mangga sa hardin.` — cooked a mango (206 lines / 56 files cook fruit, ice cream, cooking oil). **H**

### 1.4 Template-level root causes (course-wide counts; each fix repairs the whole class)

| # | Defect | Course-wide | Producer (file:maker) | Fix |
|---|---|---:|---|---|
| L1 | `Kumain ako ba…?` / `siya ba` / `kami ba` / `sila ba` — `ba` must precede disyllabic pronouns (`Kumain ba ako`), only `ka/ko/mo` precede it | 677 lines / 86 files | `makers.mjs:164` `baQuestion` builds `[verb, pron.ang, "ba"]` for every pronoun | order enclitics: `[verb, ...(mono ? [pron.ang, "ba"] : ["ba", pron.ang])]` where mono = `ka` |
| L2 | `Hindi pa ka…`, `Kumain na ka`, `Kumakain pa ka`, `Kumain din ka` — `ka` precedes `na/pa/din/rin` | 367 / 116 | `focus-everyday.mjs` negation maker 2 (`["hindi","pa",pron.ang]`), particles makers 1, 2, 4 | same enclitic rule: mono pronoun first, then particle; disyllabic pronoun after the particle |
| L3 | `Kumain ka po ng…!` register clash | 1,440 / 89 | `makers.mjs:314` `command` polite: `[imp, "ka", polite ? "po" : null]` | polite → `[imp, "po", "kayo"]` (as polite-requests maker 3 already does) |
| L4 | `Sobrang masarap ng isda.` | 567 / 88 | `focus-conversational.mjs` describing-people maker 2 + `qa` | `["sobrang", adj.tl, "ang", noun.tl]` (keep full adjective, use `ang`) |
| L5 | `Ang hal ng…!`, `Ang rumi ng…`, `kasingrumi` | 56 / 24 | describing-people maker 3 `replace(/^ma/,"")`; `makers.mjs:336 equalityAdjective` | add `root` to ADJECTIVES for irregular ones: `mahal→mahal`, `marumi→dumi`, `marami→dami`; use `adj.root ?? derived` in both places; `sobrang`/`ang X ng` use `adj.root` |
| L6 | `… ng mapa pa rin.` | 117 / 26 | `focus-mastery.mjs` concession maker 2 `${bare(c.tl)} pa rin.` | insert after the pronoun: `c.tl.replace(new RegExp(`\\b${p.ang}\\b`), `pa rin ${p.ang}`)` — for `ka`: `ka pa rin` |
| L7 | `Gaano kadalas ka…` | 182 dialogue lines | frequency `qa` | `["gaano", "ka", "kadalas", vf(...)]`; key stays `kadalas` |
| L8 | `Hindi ako kumakain ng isda kailanman.` — sentence-final `kailanman` is stilted | 342 / 91 | frequency maker 4 | `["hindi", pron, vf(prog), obj, "kahit kailan"]` (key `kahit`, options `kahit / palagi / minsan`) **M** |
| L9 | `Nagwalis ang marami sa bahay kahapon.` | 305 / 29 | news-register maker 3 | `["marami", "ang", vf(verb,"comp"), obj?, "sa", place, "kahapon"]` with verbs restricted to intransitive/loc verbs; drop object-taking verbs |
| L10 | `Nagsimula ang pagtatayo ng bagong dagat/gubat/bayan…` | 24 / 9 | news-register maker 4 | restrict place to a `buildable` list: bahay, paaralan, ospital, simbahan, palengke, tulay, terminal, mall, opisina, klinika, kapilya |
| L11 | `Magkano ang guro/turista/palengke?` | 159 / 21 | `focus-foundation.mjs` asking maker 1 + `qa` use `THING_CATS` (includes person, place) | pick `["thing","food","drink"]` and exclude `noObj`/`proper` |
| L12 | `Diyos si Ben.`, `Pamilya si Ben.`, `Koponan kami.`, `Ito ang Diyos mo` | 187 / 41 | identity makers, naming, mine-yours: `ctx.pick(["person"])` returns proper/collective nouns | add `collective: true` to pamilya, koponan, banda, koro, kausap; identity/`person` picks filter `!proper && !collective`; `naming`/`mine-yours` filter `!proper` |
| L13 | `Gusto ko ng gulong` / `Sumakay ako ng gulong` | 131 / 47 | `context.mjs` RIDES = every transport `thing` | add `ride: true` to bus, dyip, traysikel, kotse, motorsiklo, bangka, eroplano, tren, bisikleta, taksi, barko; RIDES filters on it |
| L14 | `Yayakap siya.` / `Yumakap ako sa plaza.` | 152 / 104 | `yakap` has no `obj` so it lands in INTRANSITIVE | give `yakap` `obj: ["person"], objIds` (or add to NARROW). Same for `sundo`-like verbs |
| L15 | Cooking fruit/ice cream/oil; buying money/trash/receipts; cleaning ice/paper | 206 / 56; 684 / 263; 48 / 23 | `luto`/`bili`/`linis` accept whole categories; `NOUN_ACTIONS` covers 14 nouns | give `luto` and `linis` `objIds`; add `noBuy` nouns to `NOUN_ACTIONS` (pera, sukli, barya, basura, alikabok, labada, resibo, ulat, kontrata, pasaporte, sulat, listahan, parsela, imbitasyon, medalya, pirma, porma, papeles, menu, guhit, kilo) |
| L16 | Verb + arbitrary theme place: `Natulog ako sa palengke`, `Naligo ako sa opisina`, `Sumakay ako sa simbahan`, `Bumaba ako sa handaan` | 72 / 55 (narrow regex; true count higher) | `context.mjs action()` adds `ctx.place()` to any intransitive with 30% chance; `wantPlace` makers force it | replace `loc:boolean` with `loc: "any" \| string[] \| false` per verb (see §3 step 2) and have `action()` honour it |
| L17 | English `went in into the`, `left from the`, `went out at the` | 127 / 98; 123 / 95; 91 / 74 | `makers.mjs PREP` + `verb.en.base` concatenation | add `en.withPlace` forms: pasok → `go into` (`went into`), labas → `go out of`, alis → `leave` (no preposition), uwi → `go home to`; `prepFor` returns `""` for them |
| L18 | English `I have not eaten yet a fish.` | 402 / 57 | negation maker 2 puts `yet` before the object | `[pron, "have not", pastPart, obj, "yet"]` |
| L19 | English `If I won't choose…, I will…` | 171 / 34 | `enNegVerb(cont)` = `won't`; `proofreadEnglish` only rewrites `will (not)` | extend the conditional regex to `won't` → `do not`/`does not` |
| L20 | `sa ngayon` = "right now" | 768 | TIMES | change to `{ tl: "ngayon din", en: "right now" }` or drop; keep `ngayon` |
| L21 | `Ito ___ mansanas` / `Si Ana ___ guro` with `ang` among options (second correct answer) | 124 / 79 | naming maker 4, identity maker 2 key options `["ay","ang","ng"]` | options `["ay", "ng", "ni"]` (both wrong in that slot) |
| L22 | `exChoiceSentence` distractors `Ito pinya ito.`, `Oo pakwan ito.` (word salad) | 11 of 630 sampled choiceSentence items | naming maker 3 key `hindi` options `["hindi","ito","oo"]` | options `["hindi","wala","huwag"]` — still wrong, but sentences that exist |
| L23 | Random two-clause pairing (because-so, while-when, conditionals, concession, two-clause, narrative, opinions, reported) | every unit of those 8 focuses (≈ 750 units) | `[ctx.action(), ctx.action()]` | curated coherent pairs — §3 step 3 |
| L24 | `baQuestion`/yes-no glosses use bare `verb.en.base` for aspect-marked forms → inconsistent match pairs | all yes-no/particles units | `makers.mjs:197` gloss | gloss with `enVerb(verb, aspect, pron)` stripped of `am/is/are`, as `clause` does |
| L25 | Identity match pairs (`ringtone=ringtone`, `menu=menu`, `app=app`, `email=email`, `hotel=hotel`, `kilo=kilo`) | 930 pairs | `build.mjs exMatch` | apply the same `answerable` loanword filter `exChoiceWord` uses |
| L26 | `Opo, salamat po, tindera/suki/dalaga.` | 51 / 11 | formal-po maker 4 | address terms only: `Nanay, Tatay, Lola, Lolo, Ate, Kuya, Manong, Manang, Ma'am, Sir` (new small list) |
| L27 | `Limang guro ang nasa mesa.` | 176 / 38 | counting maker 2 (`person` in cats, fixed `mesa`) | cats `thing/food/drink`; place `nasa ${ctx.place().tl}` for animals/people |
| L28 | `Diyos ito` / `Pasko ito` — proper nouns in `naming` | (inside L12 count) | `ctx.pick` ignores `proper` unless `countable` | `pick` filters `proper` by default; `countable` additionally filters `mass` |

Confidence: L1–L7, L9, L11–L19, L21, L24, L25, L27, L28 **H**; L8, L10, L20, L22, L23, L26 **M**. Not counted as errors: `Sa Lunes kami maglilinis` (743 lines — fronted adverbial + enclitic pronoun, acceptable speech), `Siguro kakain ako` (**L**, colloquial), `Minsan akong kumakain` (**L**).

### 1.5 Lexicon entries that are wrong or badly glossed

- `almusalan` "dining area" (→ `kainan` or drop); `sa ngayon` "right now"; `damit` "shirt" (it is "clothes"; the hand units use `damit`=clothes and `kamiseta`/`polo` for shirt — the generated units teach the opposite; **H**); `baka` appears twice with different senses (`beef` in food, `cow` in farm) → `mergeVocab` dedupes on lemma so the phrasebook shows only "beef"; `boses` appears twice (music, phone); `araw` twice (sun / day); `gamit` glossed "belongings" (plural-only, breaks `a`); `pantalon` `pl: "pants"` but `enNP` still emits `a pants`; `pinggan` = "plate/dish" fine, `plato` also "plate" (both drilled as different words); `bata` "young" (adjective) vs `bata` "child" (noun) collide in match pools; `text` "text" and `load` "phone credit" are fine Taglish but `text` also matches the English chip filler; `STATES` includes `excited` (Taglish; acceptable but drills nothing); `IDIOMS`: `mabigat ang kamay` = "unwilling to help" (**M** — usually "heavy-handed/lazy to work"), `malikot ang kamay` = "light-fingered" (**M**, ok), `hindi mahulugang karayom` ✓, `nagbibilang ng poste` ✓, `bukambibig` ✓ ; `PROVERBS[7]` `Walang matimtimang birhen sa matiyagang manalangin` glossed "Persistence wins in the end" — fine as a free gloss.
- `NOUN_ACTIONS.kilo: []` correctly blocks everything; `presyo` is never used (abstract) although it is the obvious `Magkano` companion.
- **104 of 517 lexicon nouns never appear in any generated sentence** (all `bodypart` and most `abstract` nouns: mata, ilong, paa, sakit, lagnat, ubo, ulan, bagyo, oras, minuto, petsa, kaarawan, pista, Pasko, kasal, misa, dasal, pag-ibig, utang, diskwento, trabaho, sahod, bakasyon, internet, laro, musika, …). No focus consumes those categories, so a third of the "vocabulary" is dead weight in `vocab.yaml` and never drilled.

---

## 2. Engineering findings

| # | Finding | Evidence | Severity / fix |
|---|---|---|---|
| E1 | **Append mode re-walks pass 2 and produces duplicate titles.** `generate.mjs:138` sets `pass = existing.length ? 2 : 1`, so raising a quota regenerates seeds `tier:focus:theme:2` that already produced published units; ids get `-4` suffixes, titles collide with the published pass-2 units. | Scratch copy with quotas +6/+4/+4/+4 produced `18t-g0868-time-describing.yaml` id `time-describing-4`, title `"Time: Describing things 2"` — identical title to published `18t-g0328-time-describing.yaml`. 18 new units, all titled `… 2`. | Blocking for this task. Compute pass per combo: `pass = 1 + count of published files ending in -${theme.id}-${focus.id}.yaml`; only generate combos whose pass ≤ `focus.maxPass` (default 1 for new focuses). |
| E2 | **`--rebuild` would silently change published exercise content.** A fresh scratch generation of `18t-g0001-food-plurals.yaml` differs from the published file by 480 lines because 918 published units were rebuilt by `review.mjs` with `review:v8:<id>:<attempt>` seeds. Lesson ids would survive, exercise bodies would not. | `diff run1/18t-g0001… units/18t-g0001…` → 480 lines | Document: never `--rebuild`/`--clean`; the plan uses append only. |
| E3 | **Generation and compilation are dominated by YAML parsing: ~220 ms per unit file.** `yaml` parses a 9 KB generated unit in 90–240 ms; 2,850 files ≈ 10.5 min per pass. `generate.mjs` parses every file **twice** (`existingUnitIds()` then `published`). | append run: **29 m 34 s** for 18 units; `perf.mjs`: 30 files parse 6.6 s. `content:build` is one parse pass + validation ≈ "several minutes". `pnpm --filter @aral/content test` 2 m 30 s, typecheck 2 m. | Fix in generator: parse once, and for dedupe seeding read `prompt_tl:`/`answer_tl:`/`id:` lines by regex (no YAML parse) — seconds instead of 20 min. For the compiler, optional: parse in `worker_threads` (built-in, no dependency). |
| E4 | `review.mjs` semantic rebuild uses `seen: new Set()` (`review.mjs:90`), so rebuilt units may duplicate sentences elsewhere; and its triggers (`-comparison.yaml`, words `hinog/magulang/…`, `containsTemporalRepeat`) fire on **newly generated** files, rewriting them on the first `review` run with a different seed. Idempotent afterwards (marks written). | code; 918 files carry `# reviewed: v8-grammar-2` | Have `generate.mjs` write both review marks on new files (the generator now embodies those fixes) so review never rebuilds fresh output; give any new review rebuild the course-wide `seen`. |
| E5 | **Only 40 distinct tips in 2,736 generated units** (10 per tier = one per focus; `buildUnit` copies `focus.tip`). The 154 figure in the product report includes 114 hand tips. Lesson titles likewise: 4 per focus. | `scan.mjs`: distinct generated tips 40 | §3 step 5 — per-unit tips built from the unit's own sentences. |
| E6 | Validator gaps: (a) identity `match` pairs pass (930); (b) a `fill_blank` whose options contain a second grammatical answer cannot be caught mechanically — generator must not emit it (L21); (c) the same sentence used twice as `arrange` in one unit (68 units) / >2 times per unit (54 units) — item-repetition is not checked; (d) `hint` is never emitted by the generator (0 hints in 98k exercises) though the schema, compiler and both clients support it. | `scan2.mjs` | Add to `validate.ts`: reject identity pairs (`normalizeAnswer(left) === normalizeAnswer(right)`); warn (not fail) on repeated `arrange` answers within a unit. Hand units already comply (v7 review removed identity pairs). |
| E7 | Audio refs: **no collisions** — 10,627 listen refs each map to one text; 894 choice word refs likewise; no ref shared between listen and choice with different text. `slug()` truncates at 64 chars; longest generated sentence is under that. `regAudio` first-wins is safe today. | `scan2.mjs` | Keep; add a compile-time error if a ref is registered with two different non-null texts (cheap, closes the door). |
| E8 | Word banks: translate bank size min 4, p25 7, median 8, p90 12 (answer words + 3 fillers); listen +2. Fillers come from the unit's own glosses and a 20-word static list, so the same distractors (`ako, siya, ang, ng, sa, na, pa, din…`) recur in every unit. | `scan.mjs` | Draw fillers from the same word class as the answer (a verb-form filler for a verb answer, another noun for a noun) — `aspectOptions` already exists for verbs. |
| E9 | `acceptTl` is never populated (0 producers), so EN→TL translations accept exactly one word order. Low impact because the bank only holds the canonical words. | grep | Leave; note for future. |
| E10 | Determinism: two runs of `generate.mjs --scale 0.01` into an empty scratch course produced byte-identical units and vocab. Seeds are `tier:focus:theme:pass`; `exDialogue` speaker names and `RECIPES` are seeded too. **Caveat:** the course-wide `seen` set makes output depend on generation order and on the published corpus, so a new focus inserted before an existing one in `focuses[]` changes which sentences later combos get — only append new focuses at the end of each array. | scratch diff | Note for the engineer. |
| E11 | `dist/web/index.json` = 1.85 MB, of which tips = 507 KB and descriptions = 156 KB, stored **inline per unit** (no dedupe), plus 11,397 lesson `{id,title,xp}` rows. Distinct tips of the same length cost nothing extra; longer tips do. | `node -e` over index.json | See §3 step 9 for the size estimate. |
| E12 | Tier contiguity and naming are sound: generated files sort inside `18t-g…/35r-g…/51q-g…/57g-g…` runs; `fileIndex` continues from the max published index; hand-authored `19-…`, `36-…`, `52-…`, `57a-f…` bracket the runs. `validateTiers` would catch a mistake. | compile.ts, validate.ts | none |
| E13 | `mergeVocab` dedupes on lowercase lemma, so homographs (`baka` beef/cow, `araw` sun/day, `boses`) keep only the first sense; new lexicon senses will be silently dropped from the phrasebook. | generate.mjs:200 | dedupe on `lemma+translation` or give homographs distinct ids (`baka_cow`). |
| E14 | `pick()` ignores `noObj`/`proper` unless `countable`; `themeSupports` checks categories only, so a theme with only `noObj` things still "supports" possession/wants makers → `Gusto ko ng alon`, `May ulap ako`. | context.mjs:70 | `pick` filters `proper` and `noObj` by default; `themeSupports` counts only pickable nouns. |
| E15 | Tests: `pnpm --filter @aral/content test` → 3 files, 73 tests pass (2 m 30 s); `typecheck` clean (2 m). `generator.test.ts` guards comparison forms, proofread rules and NOUN_ACTIONS only — none of L1–L28 has a test. | run | Plan adds a `generator-grammar.test.ts` (§3 step 8). |

---

## 3. Expansion plan (prioritised, executable through the generator only)

**Hard constraints (restate in the PR):** every lesson id and exercise id in `baseline-sync_catalog-v8.json` still exists with the same `exerciseCount` (generated exercise ids are positional `${lessonId}-ex${n}`, so lesson id + count ⇒ exercise ids) and the same `xp`; `course.yaml` `version: 8 → 9`; tiers contiguous; `review` idempotent; schema unchanged (no new field is needed — everything below fits the existing `tip`, `hint`, `accept`, `options`, `notes`); no new dependencies; hand-authored units untouched; never `--rebuild`/`--clean`.

**Shape decision.** The measured problem is 102k exercises drilling ~1,230 word forms with 40 tips and random slot filling. So the order is: (1) fix the templates and re-review the published units in place (ids kept), (2) add *material* — themes, verbs, focuses, tips, hints — (3) then add units only where a **new focus × theme** exists, one pass each. Recommended size: **+420 generated units** (Foundation +90, Everyday +120, Conversational +120, Mastery +90 → 3,270 units, ~13,080 lessons, ~117,700 exercises), i.e. +15%, every one of them carrying a focus or vocabulary the course did not have. Not more: Foundations alone is already 3,597 lessons; the product report's "nobody finishes a track" stands, and extra passes over the existing grid are pure drill. Vocabulary target **1,231 → ≥ 2,050 lemmas** (of which ≥ 1,900 actually appear in an exercise; today 104 lexicon nouns never do).

### Step 0 — safety rails (do first)
1. Copy nothing; the baseline is already at the scratch path above. Write `packages/content/scripts/check-ids.mjs` (repo file, fine for the engineer):
   ```js
   // node packages/content/scripts/check-ids.mjs <baseline.json> [dist/sync_catalog.json]
   import { readFileSync } from "node:fs";
   const [b, n = "packages/content/dist/sync_catalog.json"] = process.argv.slice(2);
   const base = JSON.parse(readFileSync(b, "utf8")), next = JSON.parse(readFileSync(n, "utf8"));
   const map = new Map(next.lessons.map((l) => [l.id, l]));
   const bad = base.lessons.filter((l) => { const m = map.get(l.id); return !m || m.exerciseCount !== l.exerciseCount || m.xp !== l.xp; });
   console.log(`baseline ${base.lessons.length} lessons; next ${next.lessons.length}; missing/changed ${bad.length}`);
   if (bad.length) { console.error(bad.slice(0, 20)); process.exit(1); }
   if (next.version <= base.version) { console.error("version not bumped"); process.exit(1); }
   ```
2. Fix E1 in `generate.mjs`: per-combo pass counting (`existingPass(theme, focus)` from file names), `focus.maxPass ?? 1` for new focuses, `maxPass: 3` on the existing focuses (matches what is published) so they generate nothing new. Fix E3: parse published units once and seed `seen` with a regex line scan. Write the two review marks on new files (E4).

### Step 1 — grammar fixes in makers/focuses (L1–L9, L11–L14, L17–L22, L24–L28) — exact edits are in the §1.4 table
Plus `grammar.mjs`: add `export const MONO_PRON = new Set(["ka","ko","mo"])` and a helper `enclitics(pron, ...particles)` that returns the correctly ordered list; use it in `baQuestion`, `clause` (negation with particles), particles/negation makers, `command`, concession `pa rin`, formal-po (`po ba kayo` is already right), `Gaano ka kadalas`.

### Step 2 — verb/place/object semantics (L15, L16)
`lexicon.mjs`: `loc` becomes one of `"any"` (punta, bili, pasok, balik, bisita, dating, hintay, upo, tayo, lakad, takbo, kain, inom, laro, trabaho, aral, dasal, kanta, sayaw, tawa, ngiti, salita, tanong, sagot, tawag, kinig, basa, sulat, gawa, hanap, kuha, pili, dala, bigay, tulong, turo, bilang, simula, langoy → only dagat/ilog/talon), `["bahay","kuwarto","hotel","probinsya"]` (tulog, higa, gising, ligo, bihis, uwi), `["bahay","bakuran","kusina","banyo","sala"]` (laba, linis, walis, plantsa, ayos, hugas, tapon, lagay), `["bundok","hagdan","puno"]` (akyat), `false` (alis, labas, sakay, yakap, sundo, hatid, benta, ani, tanim, sakit, sayang, handa, sukat, ipon, isip, kuwento). `context.mjs action()`: place only when `verb.loc === "any"` (theme place) or a listed place exists in the theme/declared pool. `luto.objIds`, `linis.objIds` (silya, mesa, kuwarto, sala, banyo, kusina, bahay, bakuran, kotse, plato, kaldero, kawali, salamin, bintana, sahig-no(noObj)…), `NOUN_ACTIONS` additions from L15. English: `withPlace` forms (L17).

### Step 3 — coherent two-clause material (L23)
New `generator/scenarios.mjs`: hand-written, theme-tagged clause pairs, ≥ 80 entries, e.g.
`{ themes: ["food","breakfast","restaurant"], cause: { state: "gutom" }, effect: { verb: "kain", objCat: "food" } }`, `{ cause: { verb: "gising", time: "maaga" }, effect: { verb: "punta", place: "paaralan" } }`, `{ first: { verb: "hugas", objIds: ["pinggan"] }, then: { verb: "tulog" } }`, `{ condition: { weather: "uulan" }, result: { verb: "hintay", place: "bahay" } }`, contrast pairs (`gusto` vs `wala pera`), concession pairs (`pagod` → `trabaho`). Expose `ctx.scenario(kind)` with kinds `cause`, `sequence`, `contrast`, `condition`, `concession`, `simultaneous`; because-so, while-when, conditionals, concession, two-clause, narrative, opinions, reported and news makers draw from it instead of `[ctx.action(), ctx.action()]`. Where a theme has no scenario, the maker returns null (the unit is skipped — better than nonsense). Semantic rebuild of the ≈ 750 published units of those focuses via `review.mjs` (course-wide `seen`, ids kept, mark `# reviewed: v9-scenarios-1`) is **recommended**; it is the same operation v8 performed on 918 units.

### Step 4 — lexicon growth (1,231 → ≥ 2,050 lemmas)
Add to `lexicon.mjs` (all with `theme`, `cat`, and `mass/pl/noObj/ride/collective/root` flags as needed); every list below must be *consumed* by a focus in step 6, or it is dead weight like the 104 orphans today:
- **Themes (new, 12):** `directions` (kanan, kaliwa, diretso, kanto, tawiran, sangang-daan, tabi, harap, likod, ibaba, itaas, malapit/malayo already), `shopping` (tawad, presyo, sukat, kulay, resibo, tindera, bayad, sukli, mamahalin, pinakamura), `cooking` (verbs below + hiwa, gisa, prito, laga, ihaw, kutsara-nang, pampalasa, sangkap, sarsa, toyo, suka, paminta), `emotions` (states + `na-` verbs), `civic` (barangay hall, kapitan, halalan, boto/botante, batas, buwis, serbisyo, reklamo, pila, permit, ID), `online` (wifi, load, app, i-download, mag-post, mag-scroll, video call, pekeng balita, password, screenshot), `weather-talk` (umuulan, maaraw, mahangin, bagyo, baha, tag-ulan, payong, init), `health-depth` (masakit ang ulo/tiyan/ngipin, lagnat, ubo, sipon, gamot, reseta, klinika, bakuna, sugat, hilo), `celebrations-depth` (Pasko, Bagong Taon, kaarawan, handaan, regalo, kanta, sayaw, salu-salo, noche buena), `transport-talk` (para po, bayad po, sa tabi lang po, sakay, baba, pamasahe, terminal, ruta, estasyon), `time-telling` (alas-, y medya, kinse, oras, minuto, umaga/hapon/gabi, maaga, huli, petsa, buwan names), `nature-depth` (bundok, ilog, talon, puno, bulaklak, hayop, kagubatan, dagat, isla — with `may`/`marami`/`maganda` frames). Reuse existing theme ids where the theme exists (`weather`, `transport`, `celebrations`, `nature`, `body`, `health`, `phone`, `technology`) — a new theme is only for genuinely new word sets; otherwise add nouns to the existing theme so `themeSupports` opens new focus×theme combos.
- **Verbs (+50, full paradigms authored, not derived):** cooking (magprito/prituhin, maggisa/gisahin, maghiwa/hiwain, maglaga, mag-ihaw/ihawin, magtimpla), experiencer `ma-` (makita/nakita, marinig/narinig, matuto, magalit, matuwa, matakot, mahulog, mawala, makatulog), everyday (magsimba, mamasyal, mamili, magbasa≠bumasa register note, magpahinga, maglakad-lakad, magbukas already, magsuot/isuot, maghubad, magtago/itago, maghanda already, magbalot, magpadala/ipadala, tumanggap/tanggapin, magbigay→ibigay, magbayad→bayaran, tumulong→tulungan, maghintay→hintayin, tumawag→tawagan, pumunta→puntahan, bumisita→bisitahin, magluto→ipagluto), civic (bumoto/iboto, magreklamo, pumila, magbayad ng buwis), online (mag-download/i-download, mag-post/i-post, mag-send/i-send, mag-video call), transport (magpara, sumakay→sakyan, bumaba→babaan, magmaneho). Object-focus coverage 18 → ≥ 45 verbs; add `-an` locative and `i-` conveyance forms as `verb.o2 = { kind: "an"|"i", ... }` so `objectFocus` can teach focus choice (no schema change).
- **Adjectives (+40)** with `root` where irregular: masaya/malungkot already; add maasim already; matalino already; add maalinsangan, maaliwalas, maulap, mabaho, mabango, madilim, maliwanag, makinis, magaspang, matamis already, maasim, mahinahon, magalang, bastos, masungit, palakaibigan, mapagbigay, matipid, gastador, mahiyain, madaldal, maingat already, pabaya, maagap, tamad already, maginhawa, mahirap already (also "poor" sense), mayaman already, payapa, delikado, ligtas, sira already, buo, basag, punô, walang laman.
- **Function words/particles (+30):** daw/raw, pala, yata, kasi, muna, sana, naman already, nga already, lamang, kaya (particle), ba already, ho, e, kung sino/ano, kahit sino, ninuman, sarili, bawat, iba, pareho, tuwing already, kanina already, mamaya already, agad, dahan-dahan, bigla.
- **Idioms +40, proverbs +12** (in `focus-mastery.mjs` lists, with `lit`), pushed to `vocab.yaml` via `mergeVocab` (`notes: Literally…` already supported).
- Fix E13 in `mergeVocab` (homograph ids) so `baka` cow and `araw` day reach the phrasebook.

### Step 5 — distinct tips, lesson titles, hints (≥ 3,000 distinct tips)
`buildUnit` gets `tip = focus.tipFor ? focus.tipFor(theme, sentences, ctx) : focus.tip`. Each focus supplies a `tipFor` that renders its rule with **two sentences from this unit's own pool** (`sentences[0].tl / .en` for the rule, one contrast example) plus one theme line (`themes.mjs` gets `note:` per theme, e.g. food: "ng after a verb marks what you ate; ang marks the dish you are talking about"). Keep tips ≤ 220 characters (E11). Lesson titles: `focus.lessonTitles` stay, but `buildUnit` appends the unit's key word (`"Nasa… — palengke"`) so a track no longer shows four identical title sets 90 times. Hints: `exFillBlank` and `exChoiceSentence` emit `hint: focus.hint(key)` for the key class (aspect → "kahapon calls for the completed form"; `ba` → "ba sits after the first word/pronoun"; enclitic → "ka comes before na/pa"). The same `tipFor` is applied to **published** generated units by the v9 review pass (tip is not an id; changing it is allowed and idempotent because it derives from the unit's own first sentences).

### Step 6 — new focuses (the carrier of the +420 units; append at the END of each focus array — E10)
Foundation (3): `body-aches` (`Masakit ang ulo ko`, `May lagnat siya`, `Ano ang masakit?`), `weather-talk` (`Umuulan.`, `Mainit ngayon.`, `May bagyo bukas.`), `time-telling` (`Alas-tres na.`, `Anong oras na?`, `Maaga pa.`). Everyday (4): `directions` (`Kumanan ka sa kanto`, `Nasa kaliwa ang bangko`, `Diretso lang po`), `transport-talk` (`Para po!`, `Bayad po`, `Magkano ang pamasahe?`), `feelings-verbs` (`Natutuwa ako`, `Nagagalit siya kasi…`), `shopping` (`Magkano po?`, `May tawad ba?`, `Mahal naman!`). Conversational (4): `focus-choice` (actor vs object vs `-an` locative/`i-` with the same verb: `Bumili ako ng isda / Binili ko ang isda / Binilhan ko si Ana ng isda`), `cooking` (imperatives + sequence markers: `Una, hiwain ang sibuyas. Pagkatapos, igisa…` — multi-line dialogue/procedure), `particles-2` (daw/raw, pala, yata, kasi, muna, sana), `phone-online` (`Nag-post ako ng larawan`, `Walang signal`, `I-download mo ang app`). Mastery (3): `civic` (halalan, batas, buwis; formal register), `dialogue-multiturn` (4–6 line dialogues with 2–3 blanks, built from scenarios — the `dialogue` type supports it; `exDialogue` currently emits exactly 2 lines), `culture-notes` (idioms/proverbs + `notes`-style tips: fiesta, bayanihan, utang na loob, po/opo, Taglish — the tip carries the note, exercises drill the phrase). Quotas in `TIERS`: 864→954, 816→936, 768→888, 288→378; the generator must reach those with pass 1 of the new focuses only (`themeSupports` gates); if a tier falls short, add nouns to themes, do not raise `maxPass`.

### Step 7 — distractor and bank quality (E6, E8, L22, L24, L25)
`exMatch` loanword filter; class-matched fillers; `exArrange` skips a sentence already used as `arrange` in this unit (`nextSentence` predicate with a per-unit `usedArrange` set); `validate.ts` identity-pair rule; compile-time audio text conflict error (E7).

### Step 8 — tests the engineer must add (`packages/content/src/generator-grammar.test.ts`)
For each of L1–L7, L9, L11–L19, L21, L24–L28: build one sentence through the maker with a fixed rng and assert the exact string (e.g. `baQuestion(... pron: siya)` → `/^\S+ ba siya\b/`; `command(polite)` → `/ po kayo /`; describing-people maker 2 → `/^Sobrang \S+ ang /`; `equalityAdjective("marumi") === "kasingdumi"`; `proofreadEnglish("If I won't eat, I will sleep.") === "If I do not eat, I will sleep."`). Plus: every focus in each tier array has a unique `id`; every `tipFor` output ≤ 220 chars and differs across two themes; `mergeVocab` keeps homographs; `existingPass()` never returns a pass that is already published.

### Step 9 — index size and per-tier index
Today: 1.85 MB for 2,850 units (≈ 650 B/unit: 4–5 lesson rows + tip + description). After +420 units at the same tip length: ≈ 2.12 MB; with tips grown to ≤ 220 chars on all units: ≈ 2.4 MB (gzip ≈ 350–450 KB because tips stop repeating). **Verdict:** a per-tier index (or moving `tip`/`description` out of the index into the unit payload, −0.66 MB) is warranted at that size, but it is a `packages/core splitCourseBundle` + web/mobile loader change, not a content-lane change; the content lane should keep tips ≤ 220 chars and hand the number to the core/web lanes. Do not put tips in a separate deduped table — a JSON-level dedupe saves ~0.4 MB but breaks `WebCourseIndex` consumers.

### Step 10 — post-regeneration sampling script and acceptance thresholds
Copy `scan.mjs` and `scan2.mjs` from `C:/Users/E/AppData/Local/Temp/claude/c--Users-E-Desktop-tagalog/c3f5d6f2-a476-4618-8e95-5ffe5ac4c81d/scratchpad/gen/` into `packages/content/scripts/` (they import only `yaml` and the generator; `scan2.mjs` imports `./generator/lexicon.mjs` — adjust the relative path). Run `node scripts/scan.mjs review-sample-2 3` after `content:generate` + `review` and again with seed `review-sample-3`. Thresholds, all on the fresh 84-item sample **and** on the course-wide counts:
- course-wide pattern counts for L1–L7, L11–L13, L17–L19, L21 = **0**; L15 "cooked fruit" = 0; "bought money…" ≤ 20 (residual `bili` senses the engineer judges acceptable, listed in the PR);
- hard-defect rate in the 84-item sample ≤ **8%** overall and ≤ 12% in any tier; semantic-nonsense items ≤ 4/84; 0 enclitic-order errors;
- identity match pairs in new units = 0; units with a repeated `arrange` sentence = 0 among new units;
- distinct generated tips ≥ 3,000 (`scan.mjs` prints it); ≥ 1,900 distinct Tagalog word forms in generated prompt/answer lines (today 1,230; `scan2.mjs` prints it); ≥ 2,050 vocab entries.
The engineer must paste the two scan outputs into the PR; the next reviewer re-runs them.

### Step 11 — verification sequence (in this order, once)
```
pnpm --filter @aral/content test            # 2.5 min today; new grammar tests included
pnpm --filter @aral/content typecheck
pnpm content:generate                       # append only; must print "+420 units" (or the exact number) and 0 duplicate titles
pnpm --filter @aral/content review          # v9 pass: in-place fixes + tipFor on published units
git diff --stat -- packages/content/course/en-tl/units | tail -1   # note the count
pnpm --filter @aral/content review          # second run
git diff --exit-code -- packages/content/course/en-tl/units       # must be clean vs the first run: commit between runs or compare hashes
node scripts/scan.mjs review-sample-2 3 && node scripts/scan2.mjs  # thresholds above
pnpm content:build                          # ONCE, at the end — rewrites packages/content/dist, which web/mobile lanes read
node scripts/check-ids.mjs "C:/Users/E/AppData/Local/Temp/claude/c--Users-E-Desktop-tagalog/c3f5d6f2-a476-4618-8e95-5ffe5ac4c81d/scratchpad/baseline-sync_catalog-v8.json"
ls -l packages/content/dist/web/index.json  # report the size against the 2.4 MB estimate
```
`course.yaml` `version: 9` is set by `--bump` or by hand before the build; the build must print `v9`. Expect `content:build` to take ~10–12 min at 3,270 units unless E3's worker-thread parse is done.

---

## 4. Considered and rejected

- **More passes over the existing focus×theme grid** (the quota knob that exists today). Rejected: it is exactly the drill the product report measured; and E1 makes it unsafe until pass counting is fixed.
- **`--rebuild` to apply template fixes cleanly.** Rejected: E2 — published exercise bodies would change wholesale and 918 review-rebuilt units cannot be reproduced; in-place review (v8 precedent) keeps ids and only touches defective strings.
- **A new schema field for tips/hints/notes or a "scenario" exercise type.** Rejected: `tip`, `hint`, `notes`, `dialogue` with N lines already cover everything in the plan; a schema change would touch core types, both clients and old-bundle loading for no content gain.
- **Runtime derivation of verb forms (infixing/reduplication) to grow the verb list cheaply.** Rejected: the authored paradigm is the one part of the generator with zero observed errors; keep it authored.
- **Deduplicating tips in `index.json` via a lookup table.** Rejected: changes `WebCourseIndex` shape (core/web lanes); size is better solved by a per-tier index there.
- **Reducing the unit count** (deleting generated units) to fix "nobody finishes". Rejected for this lane: ids must stay; the product-level fix (launch slice / percentage unlock) is a core/web decision.
- **Piper TTS run as part of this work.** Out of scope; but note the audio-text conflict guard (E7) protects it.
- **Replacing `yaml` with a faster parser.** Rejected: no new dependencies; regex line scans for the generator's dedupe seeding and worker threads for the compiler get most of the win.

---

## 5. Commands run and what they showed

- `git log --oneline -12` — HEAD 7db8d63 (web UI review); the last content commit is the v8 generation.
- `cp packages/content/dist/sync_catalog.json → scratch/baseline-sync_catalog-v8.json` (v8, 11,397 lessons, 102,550 exercises) and `dist/web/index.json → scratch/baseline-web-index-v8.json` (1,845,219 B).
- `pnpm --filter @aral/content test` → 3 files / 73 tests pass in 2 m 30 s; `typecheck` clean in 2 m.
- Scratch copy of the generator + `course.yaml`/`vocab.yaml` (`scratch/gen`, node_modules junction to `packages/content/node_modules`): `node generator/generate.mjs --scale 0.01` twice into empty unit dirs → 28 units each, `diff -r` identical, vocab identical (**deterministic**); 8 s per run.
- Scratch copy with the full published units (`scratch/gen2`) and quotas +6/+4/+4/+4: `generate.mjs --scale 1` → **29 m 34 s**, 18 units appended, every one titled `"… 2"` with ids `-4`/`-3`, duplicating published pass-2 titles (E1). `diff` of fresh `18t-g0001-food-plurals.yaml` vs published: 480 lines (E2).
- `scan.mjs` (line scan of 2,736 files + full parse of 160): pattern counts in §1.4, 40 distinct generated tips, 2,736 distinct titles, 1,448 ids with a numeric suffix (passes 2–3 exist), 84-item stratified sample in §1.3; word-bank sizes E8.
- `scan2.mjs`: 0 audio-ref collisions; 930 identity match pairs of 43,776; 68 units repeat an `arrange` sentence; 54 units repeat a sentence >2×; 182 `Gaano ___ ka` dialogue lines; 768 `sa ngayon`; 1,230 distinct Tagalog word forms in generated sentences; 104 of 517 lexicon nouns never used; 79 verbs (18 with object focus), 70 adjectives.
- `perf.mjs`: `yaml.parse` 90–240 ms per 8–10 KB unit file; 30 files 6.6 s → ≈ 631 s for one pass over 2,850 files (E3).
- `node -e` over `dist/web/index.json`: keys `id, version, title, baseLang, targetLang, tiers, units, vocabFile, reviewFiles`; per-unit rows carry `tip` (507 KB total) and `description` (156 KB) inline.
- Read: `CLAUDE.md`, `packages/content/README.md`, `generator/README.md`, `docs/TESTING.md` (content section), `docs/CONTENT-REVIEW-FINDINGS.md`, `docs/OPUS-DOC.md` §3, `opusreport/PRODUCT-REPORT.md` §3–4, all 14 generator files, `compile.ts`, `schema.ts`, `validate.ts`, `web-assets.ts`, `generator.test.ts`, `course.yaml`, `vocab.yaml` head, `packages/core/src/content-split.ts` (splitCourseBundle), hand units `20-verbs-um-mag.yaml`, `57b-politics-civics.yaml` (for the quality bar: explicit hints, `accept` lists, aspect-consistent match pairs — the generated units meet none of these).
