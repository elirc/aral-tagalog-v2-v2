/**
 * The word-picking context handed to every sentence maker.
 *
 * Its job is to keep a unit *thematic*: the noun slots are filled from the
 * unit's own theme wherever the maker's requirements allow, and only supporting
 * words (places, people, verbs) fall back to the global lexicon.
 */

import {
  ADJECTIVES,
  NOUNS,
  NOUN_ACTIONS,
  DAYS,
  NAMES,
  NUMBERS,
  PLACES,
  PEOPLE,
  STATES,
  TIMES,
  TRANSITIVE,
  VERB,
  VERBS,
  nounsFor,
  adjectivesFor,
  adjectiveFits,
  possessable,
} from "./lexicon.mjs";
import { PRONOUN, PRONOUNS } from "./grammar.mjs";

/**
 * Verbs kept out of the random pools, reachable by id when a focus wants
 * them: they need a complement the pools cannot supply (you live somewhere,
 * pick someone up, put something somewhere, hug someone, ride a vehicle,
 * get off at a stop). Without it they read as fragments (L14).
 */
const NARROW = new Set(["tira", "sundo", "lagay", "yakap", "sakay", "baba"]);
/** verbs that read fine with no object at all */
const INTRANSITIVE = VERBS.filter((v) => !v.obj && !NARROW.has(v.id));
/** things people ride, for the transport frames (not a tire) (L13) */
const RIDES = NOUNS.filter((n) => n.ride);
/** never a place adjunct, whatever the verb (sa langit is an idiom; nobody goes to the canal) */
const NEVER_PLACE = new Set(["langit", "kanal"]);

const CORE_PRON_IDS = ["ako", "ikaw", "siya", "ako", "siya", "kami", "sila"];

export function makeContext(theme, rng) {
  const themeNouns = nounsFor(theme.id);
  const byCat = (cats) => themeNouns.filter((n) => cats.includes(n.cat));
  const themePlaces = byCat(["place"]);
  const themePeople = byCat(["person"]);
  const declared = theme.places ?? [];
  // theme places first, then the declared fallbacks, deduped by Tagalog word
  const placeChoices = [...themePlaces, ...declared].filter(
    (p, i, all) => all.findIndex((q) => q.tl === p.tl) === i,
  );
  if (placeChoices.length === 0) placeChoices.push(...PLACES.slice(0, 6));
  // sa langit / sa kanal are idioms or nowhere anyone goes: never a location
  for (let i = placeChoices.length - 1; i >= 0; i--) if (NEVER_PLACE.has(placeChoices[i].tl)) placeChoices.splice(i, 1);

  /**
   * Every verb/object pairing this theme allows. A verb with `objIds` only
   * accepts the words on its list — you throw away rubbish, not a table — so
   * pairing up front is what keeps generated sentences sensible.
   */
  const objects = byCat(["food", "drink", "thing"]).filter((n) => !n.proper && !n.noObj);
  /** the theme places this verb can happen at (VERB_PLACES in the lexicon) */
  const placesFor = (verb) => {
    if (verb.loc === "any") return placeChoices.filter((p) => !NEVER_PLACE.has(p.tl));
    if (Array.isArray(verb.loc)) return placeChoices.filter((p) => verb.loc.includes(p.tl));
    return [];
  };
  const habitOk = (verb) => verb.habit !== false;
  const pairs = [];
  for (const verb of TRANSITIVE.filter((verb) => !NARROW.has(verb.id)))
    for (const obj of objects)
      if ((!NOUN_ACTIONS[obj.tl] || NOUN_ACTIONS[obj.tl].includes(verb.id)) &&
          (verb.objIds ? verb.objIds.includes(obj.tl) : verb.obj.includes(obj.cat)))
        pairs.push({ verb, obj });

  const ctx = {
    theme,
    rng,

    /** every noun belonging to this theme */
    themePool: () => themeNouns,

    /**
     * One theme noun of the given categories (null when the theme has none).
     * Proper nouns (Diyos, Pasko) are never picked (L28). `countable` drops
     * mass nouns, `tangible` drops things you cannot own, want or buy (alon,
     * ulap, hagdan) (E14), `individual` drops collective people (pamilya,
     * koponan) that cannot be one person's identity (L12).
     */
    pick: (cats, { countable = false, tangible = false, individual = false, wanted = false, possessed = false } = {}) => {
      let pool = byCat(cats).filter((n) => !n.proper);
      // "ang palengke ko", "may pating ako": only what a person can have (possessable)
      if (possessed) pool = pool.filter(possessable);
      if (tangible) pool = pool.filter((n) => n.cat !== "animal" || !n.wild);
      if (countable) pool = pool.filter((n) => !n.mass && !n.unique);
      if (tangible || wanted) pool = pool.filter((n) => !n.noObj);
      // nobody asks for trash or dirty laundry
      if (wanted) pool = pool.filter((n) => !n.unwanted);
      if (individual) pool = pool.filter((n) => !n.collective);
      return pool.length ? rng.pick(pool) : null;
    },

    comparisonPair: () => {
      const groups = ["thing", "food", "drink", "animal", "place", "person"]
        .map((cat) => byCat([cat]).filter((noun) => !noun.noObj && !noun.proper && !noun.ingredient && !noun.collective))
        .filter((pool) => pool.length >= 2);
      return groups.length ? rng.sample(rng.pick(groups), 2) : [];
    },

    /** n distinct theme nouns of the given categories */
    sample: (cats, n) => rng.sample(byCat(cats).filter((x) => !x.proper), n),

    /**
     * Where this theme happens. Theme nouns that are places win; otherwise the
     * theme's declared `places` list, which exists precisely so a food unit
     * never lands on "many fish at the cinema".
     */
    place: () => rng.pick(placeChoices),
    placePool: () => placeChoices,

    person: () => (themePeople.length ? rng.pick(themePeople) : rng.pick(PEOPLE)),

    /** an adjective true of this noun (and of `other`, for comparisons); null when none is */
    adj: (noun, other = noun, { compare = false } = {}) => {
      const pool = ADJECTIVES.filter((adj) => adjectiveFits(adj, noun) && adjectiveFits(adj, other) &&
        (!compare || adj.compare !== false));
      return pool.length ? rng.pick(pool) : null;
    },
    adjPool: (cat) => {
      const pool = adjectivesFor(cat);
      return pool.length >= 3 ? pool : ADJECTIVES;
    },

    state: () => rng.pick(STATES),
    name: () => rng.pick(NAMES),
    number: ({ big = false } = {}) => rng.pick(big ? NUMBERS.slice(9) : NUMBERS.slice(0, 10)),
    numberPool: () => NUMBERS,
    day: () => rng.pick(DAYS),
    dayPool: () => DAYS,
    rideNoun: () => rng.pick(RIDES),

    pron: () => PRONOUN[rng.pick(CORE_PRON_IDS)],
    pronById: (id) => PRONOUN[id],
    pronPool: () => PRONOUNS,

    verbById: (id) => VERB[id],
    // "noong isang taon" / "sa isang taon" make trivial actions odd ("I got soup in a year")
    time: (aspect) => rng.pick(TIMES.filter((t) => t.aspect === aspect && !t.habitual && !t.rare)) ?? rng.pick(TIMES),
    timeById: (tl) => TIMES.find((t) => t.tl === tl) ?? TIMES[0],
    habitTime: (pos) => {
      const pool = TIMES.filter((t) => t.habitual && t.pos === pos);
      return pool.length ? rng.pick(pool) : TIMES.find((t) => t.habitual);
    },

    /**
     * A verb with a theme-appropriate object and, when the pairing makes
     * sense, a place. A place is only ever one the verb takes (VERB_PLACES)
     * and the theme offers, so no one sleeps at the market (L16).
     *   needObj   — the verb must have an object (null when the theme has none)
     *   wantPlace — the action must happen somewhere (null when impossible)
     *   habitual  — only verbs that make sense as a routine
     *   verbs     — restrict to these verb ids
     *   exclude   — never these verb ids
     */
    action: ({ needObj = false, wantPlace = false, habitual = false, verbs = null, exclude = null } = {}) => {
      const allowed = (verb) => (!habitual || habitOk(verb)) && (!verbs || verbs.includes(verb.id)) &&
        (!exclude || !exclude.includes(verb.id)) &&
        (!wantPlace || placesFor(verb).length > 0);
      const okPairs = pairs.filter(({ verb }) => allowed(verb));
      const okIntransitive = INTRANSITIVE.filter((verb) => allowed(verb) && (!verb.locOnly || placesFor(verb).length > 0));
      if (okPairs.length > 0 && (needObj || okIntransitive.length === 0 || rng.chance(0.75))) {
        const { verb, obj } = rng.pick(okPairs);
        const places = placesFor(verb);
        const place = wantPlace || (places.length && rng.chance(0.25)) ? rng.pick(places) : null;
        return { verb, obj, place };
      }
      if (needObj || okIntransitive.length === 0) return null;
      const verb = rng.pick(okIntransitive);
      const places = placesFor(verb);
      const place = places.length && (wantPlace || verb.locOnly || rng.chance(0.3)) ? rng.pick(places) : null;
      return { verb, obj: null, place };
    },

    /** where this verb can happen in this theme (empty when nowhere sensible) */
    placesFor,

    /** a verb that has a full object-focus paradigm, with a theme object */
    objectAction: ({ verbs = null } = {}) => {
      const focused = pairs.filter((p) => p.verb.o && (!verbs || verbs.includes(p.verb.id)));
      return focused.length ? rng.pick(focused) : null;
    },

    /** every verb/object pairing this theme allows */
    pairs: () => pairs,
  };

  return ctx;
}

/** does this theme have at least one noun in each required category? */
export function themeSupports(theme, needs) {
  if (!needs || needs.length === 0) return true;
  // proper nouns are never picked, so they cannot make a theme "support" a maker
  const pool = nounsFor(theme.id).filter((n) => !n.proper);
  return needs.some((cat) => pool.some((n) => n.cat === cat));
}
