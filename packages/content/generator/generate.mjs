import { writeTextAtomically as writeFileSync } from "./write.mjs";
/**
 * Course generator (CNT-10): expands the hand-authored course with themed,
 * grammar-focused units built from the lexicon in generator/lexicon.mjs.
 *
 *   node generator/generate.mjs            # full run
 *   node generator/generate.mjs --scale .02  # small sample, for eyeballing
 *   node generator/generate.mjs --clean      # remove generated units and stop
 *
 * Default runs append missing units without changing published lessons.
 * Use --rebuild only for an intentional full content replacement.
 *
 * Generated units are written as ordinary YAML into course/en-tl/units, named
 * so they sort *inside* their tier's run (tier contiguity is enforced by the
 * compiler). Default runs retain published units. --rebuild explicitly replaces
 * generated units; hand-authored units are never rewritten.
 */

import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { parse, stringify } from "yaml";
import { GENERATED_MARK, REVIEW_MARKS, comboKey, publishedPasses, scanPublished, sentenceKey } from "./published.mjs";

import { rngFrom, slug } from "./grammar.mjs";
import { buildUnit } from "./build.mjs";
import { themeSupports } from "./context.mjs";
import { THEMES } from "./themes.mjs";
import { FOUNDATION_FOCUSES } from "./focus-foundation.mjs";
import { EVERYDAY_FOCUSES } from "./focus-everyday.mjs";
import { CONVERSATIONAL_FOCUSES } from "./focus-conversational.mjs";
import { MASTERY_FOCUSES, IDIOMS } from "./focus-mastery.mjs";
import { ADJECTIVES, COLORS, NOUNS, NUMBERS, STATES, TIMES, VERBS } from "./lexicon.mjs";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const courseDir = join(root, "course", "en-tl");
const unitsDir = join(courseDir, "units");

/**
 * Where each tier's generated files sort, and (optionally) the unit count a
 * full run must reach. Append runs only add pass 1 of theme x focus combos
 * that have no published unit yet (`focus.maxPass`, default 1), so nothing
 * here can make a run re-walk the published grid.
 */
export const TIERS = [
  { id: "foundation", focuses: FOUNDATION_FOCUSES, prefix: "18t-g", xp: 10 },
  { id: "everyday", focuses: EVERYDAY_FOCUSES, prefix: "35r-g", xp: 15 },
  { id: "conversational", focuses: CONVERSATIONAL_FOCUSES, prefix: "51q-g", xp: 20 },
  { id: "mastery", focuses: MASTERY_FOCUSES, prefix: "57g-g", xp: 25 },
];

function args() {
  const argv = process.argv.slice(2);
  const scale = Number((argv.find((a) => a.startsWith("--scale")) ?? "").split("=")[1] ?? argv[argv.indexOf("--scale") + 1] ?? 1);
  return {
    scale: Number.isFinite(scale) && scale > 0 ? scale : 1,
    clean: argv.includes("--clean"),
    bump: argv.includes("--bump"),
    rebuild: argv.includes("--rebuild"),
  };
}

function removeGenerated() {
  let removed = 0;
  for (const file of readdirSync(unitsDir)) {
    if (!file.endsWith(".yaml")) continue;
    if (!TIERS.some((t) => file.startsWith(t.prefix))) continue;
    rmSync(join(unitsDir, file));
    removed += 1;
  }
  return removed;
}

/**
 * The append plan for one tier: every theme x focus combo whose next pass is
 * still within the focus's `maxPass` (default 1), in a fixed shuffled order.
 * Published passes are counted per combo from file names (E1), so a run can
 * never re-issue a seed that already produced a published unit.
 */
export function appendPlan(tier, files) {
  const passes = publishedPasses(files, tier.prefix);
  const grid = [];
  for (const focus of tier.focuses) {
    for (const theme of THEMES) {
      if (!focus.makers.some((m) => themeSupports(theme, m.needs))) continue;
      if (focus.themes && !focus.themes.includes(theme.id)) continue;
      const done = passes.get(comboKey(theme, focus)) ?? 0;
      if (done >= (focus.maxPass ?? 1)) continue;
      grid.push({ focus, theme, pass: done + 1 });
    }
  }
  return rngFrom(`plan:${tier.id}`).shuffle(grid);
}

function main() {
  const { scale, clean, bump, rebuild } = args();
  if (!existsSync(unitsDir)) mkdirSync(unitsDir, { recursive: true });

  const removed = clean || rebuild ? removeGenerated() : 0;
  if (clean) {
    console.log(`removed ${removed} generated unit files`);
    return;
  }

  // One line scan of every published file (no YAML parse, E3) gives the unit
  // ids, the per-combo pass counts and the sentences to deduplicate against.
  const published = scanPublished(unitsDir);
  const usedIds = new Set(published.map((p) => p.id).filter(Boolean));
  const idFor = (base) => {
    let id = slug(base).replace(/_/g, "-");
    let n = 2;
    while (usedIds.has(id)) id = `${slug(base).replace(/_/g, "-")}-${n++}`;
    usedIds.add(id);
    return id;
  };

  // one course-wide set: no generated unit repeats another's sentence.
  // Existing lessons are a published contract: keep IDs, answers, and order.
  const seen = new Set();
  for (const { sentences } of published) for (const sentence of sentences) seen.add(sentenceKey(sentence));

  const stats = { units: 0, lessons: 0, exercises: 0, skipped: 0 };
  const files = published.map((p) => p.file);

  for (const tier of TIERS) {
    const plan = appendPlan(tier, files);
    const existing = files.filter((file) => file.startsWith(tier.prefix)).length;
    const cap = scale === 1 ? Infinity : Math.max(1, Math.round(plan.length * scale));
    let made = 0;
    let fileIndex = files.filter((file) => file.startsWith(tier.prefix)).reduce((max, file) => Math.max(max,
      Number(file.slice(tier.prefix.length).match(/^\d+/)?.[0] ?? 0)), 0) + 1;
    for (const { focus, theme, pass } of plan) {
      if (made >= cap) break;
      const unit = buildUnit({
        focus,
        theme,
        index: pass,
        seed: `${tier.id}:${focus.id}:${theme.id}:${pass}`,
        seen,
        xp: tier.xp,
        idFor,
      });
      if (!unit) {
        stats.skipped += 1;
        continue;
      }
      const name = `${tier.prefix}${String(fileIndex).padStart(4, "0")}-${comboKey(theme, focus)}.yaml`;
      // New units are built by the current generator, which already embodies
      // every review correction, so they carry every review mark (E4): the
      // review must never rebuild fresh output with a different seed.
      writeFileSync(
        join(unitsDir, name),
        [GENERATED_MARK, ...REVIEW_MARKS, stringify(unit, { lineWidth: 0 })].join("\n"),
        "utf8",
      );
      made += 1;
      fileIndex += 1;
      stats.units += 1;
      stats.lessons += unit.lessons.length;
      stats.exercises += unit.lessons.reduce((n, l) => n + l.exercises.length, 0);
    }
    console.log(`  ${tier.id}: ${existing} published + ${made} new units (${plan.length} open theme×focus combos)`);
    if (tier.expect !== undefined && scale === 1 && existing + made < tier.expect)
      throw new Error(`${tier.id}: ${existing + made} units, expected at least ${tier.expect}; add reviewed templates or nouns, do not raise maxPass`);
  }

  const addedVocab = mergeVocab();
  if (bump && (stats.units > 0 || addedVocab > 0)) bumpVersion();

  console.log(
    `✓ generated ${stats.units} units, ${stats.lessons} lessons, ${stats.exercises} exercises; ` +
      `${addedVocab} new vocab entries (${stats.skipped} combos skipped for thin material)`,
  );
}

/**
 * Adds every lexicon word the generator can use to vocab.yaml (skipping lemmas
 * the hand-authored list already carries) so practice mode and the phrasebook
 * see the new material too.
 */
function mergeVocab() {
  const file = join(courseDir, "vocab.yaml");
  const raw = readFileSync(file, "utf8");
  const existing = parse(raw) ?? [];
  const lemmas = new Set(existing.map((v) => String(v.lemma).toLowerCase()));
  const ids = new Set(existing.map((v) => v.id));
  const senses = new Set(existing.map((v) => `${String(v.lemma).toLowerCase()}|${String(v.translation).toLowerCase()}`));

  const candidates = [
    // a noun marked `homograph` is a second sense of a lemma the list already
    // has (baka: cow / beef) and gets its own entry instead of being dropped (E13)
    ...NOUNS.map((n) => ({ lemma: n.tl, translation: n.en, homograph: Boolean(n.homograph) })),
    ...ADJECTIVES.map((a) => ({ lemma: a.tl, translation: a.en })),
    ...STATES.map((s) => ({ lemma: s.tl, translation: s.en })),
    ...COLORS.map((c) => ({ lemma: c.tl, translation: c.en })),
    ...NUMBERS.map((n) => ({ lemma: n.tl, translation: n.en })),
    ...TIMES.map((t) => ({ lemma: t.tl, translation: t.en })),
    ...VERBS.flatMap((v) => [
      { lemma: v.f.inf, translation: `to ${v.en.base}` },
      { lemma: v.f.comp, translation: v.en.past },
      { lemma: v.f.prog, translation: `is ${v.en.ing}` },
    ]),
    ...IDIOMS.map((i) => ({ lemma: i.tl, translation: i.en, notes: `Literally: ${i.lit}.` })),
  ];

  const added = [];
  for (const c of candidates) {
    const key = c.lemma.toLowerCase();
    const sense = `${key}|${c.translation.toLowerCase()}`;
    if (c.homograph ? senses.has(sense) : lemmas.has(key)) continue;
    lemmas.add(key);
    senses.add(sense);
    let id = slug(c.lemma);
    let n = 2;
    while (ids.has(id)) id = `${slug(c.lemma)}_${n++}`;
    ids.add(id);
    added.push({ id, lemma: c.lemma, translation: c.translation, audio: id, ...(c.notes ? { notes: c.notes } : {}) });
  }
  if (added.length === 0) return 0;

  // Append only: replacing the generated section would delete previously
  // published vocabulary whenever a later run introduced a new lexicon word.
  const base = raw.replace(/\s*$/, "\n");
  writeFileSync(file, `${base}\n# Additional generated vocabulary\n${stringify(added, { lineWidth: 0 })}`, "utf8");
  return added.length;
}

/** published content changed, so the bundle version has to move */
function bumpVersion() {
  const file = join(courseDir, "course.yaml");
  const raw = readFileSync(file, "utf8");
  const current = Number(parse(raw).version);
  const next = current + 1;
  writeFileSync(file, raw.replace(/^version:\s*\d+$/m, `version: ${next}`), "utf8");
  console.log(`  course version ${current} -> ${next}`);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();
