"use client";

import { useClock } from "@/lib/use-clock";

import Link from "next/link";
import { useDeferredValue, useMemo, useState, type CSSProperties } from "react";
import {
  findNextLesson,
  DEFAULT_DAILY_GOAL_XP,
  displayStreak,
  playableLessonIds,
  localDayKey,
  PRACTICE_XP,
  tierStatuses,
  type TierStatus,
  type UnitOverview,
} from "@aral/core";
import { ContentLoadError } from "@/components/ContentLoadError";
import { Skeleton } from "@/components/Skeleton";
import { Header } from "@/components/Header";
import { QuestPanel } from "@/components/QuestPanel";
import { TierPlacement } from "@/components/TierPlacement";
import { useCourseIndex } from "@/lib/content";
import { deviceTz, useProgress } from "@/lib/progress";
import { useStableArray } from "@/lib/stable";
import { buildUnitIndex, filterUnits } from "@/lib/unit-search";
import { usePrefetchLesson } from "@/lib/use-prefetch";

/** Unit badges cycle through --unit-1…6 (@aral/ui `unitColors`) via .unit-c0…5. */
const UNIT_COLOR_COUNT = 6;
const NO_UNITS: UnitOverview[] = [];
const LESSON_STATE_TEXT = { done: "completed", next: "up next", locked: "locked", open: "available" } as const;

export default function CourseMapPage() {
  const { progress, ready: progressReady, user } = useProgress();
  // The unit index is fetched, not bundled (see lib/content.ts); until it
  // arrives the page shows the same loading state it shows for progress.
  const { index, error: indexError, retry: retryIndex } = useCourseIndex();
  const units = index?.units ?? NO_UNITS;
  const courseTiers = index?.tiers;
  const ready = progressReady && index !== null;
  const clockNow = useClock();
  const [selectedTier, setSelectedTier] = useState("");
  // Progress is re-derived every 30 s with new-but-equal arrays; keeping their
  // identity means the memos below recompute only when the ids really change.
  const completedIds = useStableArray(progress.completedLessonIds);
  const unlockedTierIds = useStableArray(progress.unlockedTierIds);
  const done = useMemo(() => new Set(completedIds), [completedIds]);
  const next = useMemo(() => findNextLesson(units, completedIds, {
    tiers: courseTiers, unlockedTierIds,
  }, selectedTier || undefined), [units, courseTiers, completedIds, unlockedTierIds, selectedTier]);
  // one idle download of the unit the hero points at — never bulk link prefetch
  usePrefetchLesson(ready ? next?.lesson.id : null);

  const tz = deviceTz();
  const now = clockNow;
  const todayXp = progress.xpByDay[localDayKey(now, tz)] ?? 0;
  const goal = progress.dailyGoalXp || DEFAULT_DAILY_GOAL_XP;
  const streak = displayStreak(progress.streak, localDayKey(now, tz));
  const started = progress.lessonsCompleted > 0;
  // Exact current exercise IDs are resolved lazily when review starts.
  const hasReview = progress.weakExerciseIds.length > 0;
  const available = useMemo(() => playableLessonIds(units, completedIds, {
    tiers: courseTiers, unlockedTierIds,
  }), [units, courseTiers, completedIds, unlockedTierIds]);
  const tiers = useMemo(() => tierStatuses(units, completedIds, {
    tiers: courseTiers, unlockedTierIds,
  }), [units, courseTiers, completedIds, unlockedTierIds]);

  return (
    <>
      <Header />
      <main id="main-content" tabIndex={-1} className="container">
        {indexError && !index ? (
          <ContentLoadError title="Could not load the course" retryLabel="Retry" onRetry={retryIndex} />
        ) : !ready ? <Skeleton bare label="Loading your course" shapes={["title", "sub", "hero", "row", "card", "card", "card"]} /> : (
          <>
            <h1 className="page-title">Learn Tagalog</h1>
            <p className="page-sub">Small lessons. A little progress every day.</p>
            {!user && (
              <p className="guest-note">
                Playing as guest — <Link href="/register">create a free account</Link> to save progress across
                devices.
              </p>
            )}

            {/* continue hero: one obvious next action instead of scanning 10 cards */}
            {next ? (
              <section className="hero">
                <div className="hero-body">
                  <p className="hero-kicker">{started ? "Jump back in" : "Start here"}</p>
                  <p className="hero-title">{next.lesson.title}</p>
                  <p className="hero-sub">
                    Unit {next.unitIndex + 1} · {next.unit.title}
                    {streak > 0 && <> · 🔥 {streak}-day streak</>}
                  </p>
                  <Link className="btn btn-primary" href={`/lesson/${next.lesson.id}`}>
                    {started ? "Continue" : "Start learning"} +{next.lesson.xp} XP
                  </Link>
                </div>
                <MiniGoalRing todayXp={todayXp} goal={goal} />
              </section>
            ) : (
              <section className="hero">
                <div className="hero-body">
                  <p className="hero-kicker">Course complete</p>
                  <p className="hero-title">You finished every lesson! 🏆</p>
                  <p className="hero-sub">Replay any lesson below to practice and earn hearts back.</p>
                </div>
                <MiniGoalRing todayXp={todayXp} goal={goal} />
              </section>
            )}

            <QuestPanel progress={progress} />

            {hasReview && (
              <Link href="/lesson/review" className="review-banner">
                <span className="review-emoji" aria-hidden>
                  🧹
                </span>
                <span className="review-text">
                  <strong>Review your mistakes</strong>
                  <span>
                    Practice saved mistakes · +{PRACTICE_XP} XP
                    · +1 ❤️
                  </span>
                </span>
                <span className="btn btn-primary">Review</span>
              </Link>
            )}

            <TierPlacement progress={progress} onPlace={setSelectedTier} />

            {tiers.length > 0 && (
              <div className="course-toolbar">
                <label htmlFor="course-track">Explore a track</label>
                <select id="course-track" value={selectedTier || next?.unit.tier || tiers[0]!.tier.id}
                  onChange={(event) => setSelectedTier(event.target.value)}>
                  {tiers.map((status) => <option key={status.tier.id} value={status.tier.id}>
                    {status.tier.title}{status.unlocked ? "" : " · Locked"}
                  </option>)}
                </select>
              </div>
            )}
            {tiers.length > 0 ? (
              tiers.filter((status) => status.tier.id === (selectedTier || next?.unit.tier || tiers[0]!.tier.id)).map((status) => (
                <TierSection
                  key={status.tier.id}
                  status={status}
                  allUnits={units}
                  done={done}
                  available={available}
                  nextLessonId={next?.lesson.id ?? null}
                  currentUnitId={next?.unit.id ?? null}
                />
              ))
            ) : (
              // flat bundle (no tiers authored): render units straight through
              <UnitList
                key={next?.unit.id ?? "complete"}
                units={units}
                offset={0}
                done={done}
                available={available}
                nextLessonId={next?.lesson.id ?? null}
                currentUnitId={next?.unit.id ?? null}
              />
            )}
          </>
        )}
      </main>
    </>
  );
}

/** One difficulty track: a header with its own progress, then its units. */
function TierSection({
  status,
  allUnits,
  done,
  available,
  nextLessonId,
  currentUnitId,
}: {
  status: TierStatus;
  allUnits: UnitOverview[];
  done: Set<string>;
  available: Set<string>;
  nextLessonId: string | null;
  currentUnitId: string | null;
}) {
  const units = useMemo(() => allUnits.filter((u) => u.tier === status.tier.id), [allUnits, status.tier.id]);
  // the compiler rejects empty tiers, but a hand-edited bundle should not crash
  if (units.length === 0) return null;
  const offset = allUnits.indexOf(units[0]!);
  const complete = status.lessonsTotal > 0 && status.lessonsDone === status.lessonsTotal;
  // The tier colour is authored content, so it arrives as data: one custom
  // property feeds both the header rule and the progress fill.
  const tierStyle = status.tier.color ? ({ "--tier-color": status.tier.color } as CSSProperties) : undefined;

  return (
    <section className={`tier ${status.unlocked ? "" : "locked"}`} style={tierStyle}>
      <header className="tier-head">
        <div className="tier-head-main">
          <h2 className="tier-title">
            {!status.unlocked && <span aria-hidden>🔒 </span>}
            {status.tier.title}
            {!status.unlocked && <span className="sr-only"> (locked)</span>}
            {complete && <span className="tier-done-tag"><span aria-hidden>★ </span>done</span>}
          </h2>
          {status.tier.description && <p className="tier-desc">{status.tier.description}</p>}
        </div>
        <div className="tier-meta">
          <span className="progress-track thin">
            <span className="progress-fill tier-fill" style={{ width: `${status.fraction * 100}%` }} />
          </span>
          <span className="tier-count">
            {status.lessonsDone}/{status.lessonsTotal} lessons
          </span>
        </div>
      </header>

      {status.unlocked ? (
        <UnitList
          key={currentUnitId ?? "complete"}
          units={units}
          offset={offset}
          done={done}
          available={available}
          nextLessonId={nextLessonId}
          currentUnitId={currentUnitId}
        />
      ) : (
        <p className="tier-locked-note">
          Finish the previous track to unlock these {units.length} units — or jump straight in with
          &ldquo;Not a beginner?&rdquo; above.
          {status.tier.entryHint && <> {status.tier.entryHint}</>}
        </p>
      )}
    </section>
  );
}

function UnitList({
  units,
  offset,
  done,
  available,
  nextLessonId,
  currentUnitId,
}: {
  units: UnitOverview[];
  /** index of the first unit within the whole course, for the numbered badge */
  offset: number;
  done: Set<string>;
  available: Set<string>;
  nextLessonId: string | null;
  currentUnitId: string | null;
}) {
  const pageSize = 12;
  const currentIndex = units.findIndex((unit) => unit.id === currentUnitId);
  const [page, setPage] = useState(() => Math.max(0, Math.floor(currentIndex / pageSize)));
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("all");
  // Normalise every unit once per list (lib/unit-search.ts); a keystroke only
  // scans the prebuilt strings, and the deferred query keeps typing responsive.
  const searchIndex = useMemo(() => buildUnitIndex(units, offset), [units, offset]);
  const deferredQuery = useDeferredValue(query);
  const filtered = useMemo(
    () => filterUnits(searchIndex, deferredQuery, filter, done),
    [searchIndex, deferredQuery, filter, done],
  );
  const pageCount = Math.max(1, Math.ceil(filtered.length / pageSize));
  const activePage = Math.min(page, pageCount - 1);
  const start = activePage * pageSize;
  const visibleUnits = filtered.slice(start, start + pageSize);
  return (
    <>
      <div className="course-search">
        <input className="search-input" type="search" aria-label="Search units" placeholder="Search topics, lessons or unit number"
          value={query} onChange={(event) => { setQuery(event.target.value); setPage(0); }} />
        <select aria-label="Filter units" value={filter} onChange={(event) => { setFilter(event.target.value); setPage(0); }}>
          <option value="all">All units</option><option value="unfinished">Unfinished</option><option value="completed">Completed</option>
        </select>
      </div>
      {(query || filter !== "all") && <p className="page-sub" role="status">{filtered.length} matching units · <button className="text-button" onClick={() => { setQuery(""); setFilter("all"); setPage(Math.max(0, Math.floor(currentIndex / pageSize))); }}>Clear filters</button></p>}
      {filtered.length === 0 && <p className="word-empty">No units found. Try another topic or clear the filters.</p>}
      {filtered.length > pageSize && (
        <nav className="unit-pages" aria-label="Course units">
          <button className="btn btn-ghost" disabled={activePage === 0} onClick={() => setPage(activePage - 1)}>
            Previous units
          </button>
          <label className="page-picker">Page <select aria-label="Unit page" value={activePage} onChange={(event) => setPage(Number(event.target.value))}>
            {Array.from({ length: pageCount }, (_, index) => <option key={index} value={index}>{index + 1} of {pageCount}</option>)}
          </select></label>
          <button className="btn btn-ghost" disabled={activePage + 1 >= pageCount} onClick={() => setPage(activePage + 1)}>
            Next units
          </button>
        </nav>
      )}
      {visibleUnits.map(({ unit, index }) => {
        const total = unit.lessons.length;
        const doneCount = unit.lessons.filter((l) => done.has(l.id)).length;
        const pct = total > 0 ? (doneCount / total) * 100 : 0;
        const isCurrent = currentUnitId === unit.id;
        const number = offset + index + 1;
        const colorClass = `unit-c${(offset + index) % UNIT_COLOR_COUNT}`;
        return (
          <details className={`unit-card ${colorClass}`} key={unit.id} open={isCurrent}>
            <summary>
              {/* decorative: the number repeats the list position, and white on
                  the lighter badge colours is not text-contrast safe */}
              <span className="unit-badge" aria-hidden>
                {number}
              </span>
              <span className="unit-head-main">
                <h3 className="unit-title">{unit.title}</h3>
                <span className="unit-head-meta">
                  <span className="progress-track thin">
                    <span className="progress-fill unit-fill" style={{ width: `${pct}%` }} />
                  </span>
                  <span className="count">
                    {doneCount}/{total}<span className="sr-only"> lessons done</span>
                  </span>
                </span>
              </span>
              {doneCount === total && <span className="unit-done-tag"><span aria-hidden>★ </span>done</span>}
              <span className="unit-chevron" aria-hidden>
                ▼
              </span>
            </summary>
            <div className="unit-body">
              {unit.description && <p className="unit-desc">{unit.description}</p>}
              {unit.tip && (
                <div className="tip-callout">
                  <span className="tip-emoji" aria-hidden>
                    💡
                  </span>
                  <span>{unit.tip}</span>
                </div>
              )}
              <UnitLessons
                unit={unit}
                done={done}
                available={available}
                nextLessonId={nextLessonId}
              />
            </div>
          </details>
        );
      })}
    </>
  );
}

function UnitLessons({
  unit,
  done,
  available,
  nextLessonId,
}: {
  unit: UnitOverview;
  done: Set<string>;
  available: Set<string>;
  nextLessonId: string | null;
}) {
  return (
    <>
      {unit.lessons.map((lesson) => {
        const isDone = done.has(lesson.id);
        const isNext = lesson.id === nextLessonId;
        const locked = !available.has(lesson.id);
        const state = isDone ? "done" : isNext ? "next" : locked ? "locked" : "open";
        return (
          <div className="lesson-row" key={lesson.id}>
            {/* the glyph is decorative; the state is spoken after the title */}
            <div className={`lesson-dot ${state}`} aria-hidden>
              {isDone ? "★" : isNext ? "▶" : locked ? "🔒" : "○"}
            </div>
            <span className="lesson-name">
              {lesson.title}
              <span className="sr-only">, {LESSON_STATE_TEXT[state]}</span>
            </span>
            <span className="spacer" />
            {locked ? (
              <span className="badge" aria-hidden>Locked</span>
            ) : (
              <Link prefetch={false} className="btn btn-primary" href={`/lesson/${lesson.id}`}>
                {isDone ? "Practice" : "Start"}
                <span className="sr-only"> {lesson.title}</span>
              </Link>
            )}
          </div>
        );
      })}
    </>
  );
}

/** Compact daily-goal ring for the hero (full editor lives on /stats). */
function MiniGoalRing({ todayXp, goal }: { todayXp: number; goal: number }) {
  const size = 92;
  const stroke = 10;
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const frac = goal > 0 ? Math.min(1, todayXp / goal) : 0;
  const met = todayXp >= goal;
  const cx = size / 2;
  return (
    <Link href="/stats" title="daily goal — view stats" className="hero-ring">
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} role="img" aria-label={`${todayXp} of ${goal} XP today`}>
        <circle className="ring-track" cx={cx} cy={cx} r={r} fill="none" strokeWidth={stroke} />
        <circle
          className={`ring-fill${met ? " met" : ""}`}
          cx={cx}
          cy={cx}
          r={r}
          fill="none"
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={`${c * frac} ${c}`}
          transform={`rotate(-90 ${cx} ${cx})`}
        />
        <text className="ring-value" x={cx} y={cx - 1} textAnchor="middle">
          {met ? "🎯" : todayXp}
        </text>
        <text className="ring-label" x={cx} y={cx + 16} textAnchor="middle">
          / {goal} XP
        </text>
      </svg>
    </Link>
  );
}
