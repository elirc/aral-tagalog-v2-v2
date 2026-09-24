import { useCallback, useDeferredValue, useMemo, useRef, useState } from "react";
import { Link, useRouter } from "expo-router";
import { Alert, FlatList, Pressable, RefreshControl, Text, TextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  displayStreak,
  findNextLesson,
  levelForXp,
  localDayKey,
  msUntilNextHeart,
  playableLessonIds,
  PRACTICE_XP,
  regenerate,
  REVIEW_LESSON_ID,
  tierStatuses,
  type UnitOverview,
} from "@aral/core";
import { ContinueHero } from "@/components/ContinueHero";
import { formatNextHeart, Header } from "@/components/Header";
import { StateView } from "@/components/StateView";
import { TrackSelector } from "@/components/TrackSelector";
import { UnitCard } from "@/components/UnitCard";
import { course, useContentUpdate, useCourseIndex } from "@/lib/content";
import { filterUnits, lazySearchIndex, searchTerms, unitPositions } from "@/lib/course-map";
import { deviceTz, newEventId, useProgress } from "@/lib/progress";
import { spacing, tierColor, useTheme } from "@/theme";

const NO_UNITS: UnitOverview[] = [];

/** Display name of a unit's difficulty tier, or null in a flat bundle. */
function tierTitle(tierId: string | undefined): string | null {
  if (!tierId) return null;
  return course.tiers?.find((t) => t.id === tierId)?.title ?? null;
}

function UpdateNotice() {
  const { colors, styles } = useTheme();
  const update = useContentUpdate();
  const [dismissed, setDismissed] = useState(false);
  if (dismissed || (update.status !== "updated" && update.status !== "failed")) return null;
  const updated = update.status === "updated";
  return (
    <View
      style={[styles.card, { flexDirection: "row", alignItems: "center", gap: spacing.sm, borderColor: updated ? colors.primary : colors.border }]}
      accessibilityLiveRegion="polite"
    >
      <Text style={[styles.body, { flex: 1 }]}>
        {updated ? "New lessons are ready — restart Aral to use them." : "Couldn't update lessons — using the built-in course."}
      </Text>
      <Pressable accessibilityRole="button" accessibilityLabel="Dismiss" onPress={() => setDismissed(true)} style={styles.iconButton}>
        <Text style={{ color: colors.textMuted, fontSize: 18 }} importantForAccessibility="no">✕</Text>
      </Pressable>
    </View>
  );
}

export default function CourseMapScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { colors, styles, toggle, mode } = useTheme();
  const { progress, user, logout, pendingCount, needsRelogin, addEvents, syncNow } = useProgress();
  // the unit index is read on demand, not parsed at launch; gate the map on it
  const { index, error: indexError, retry: retryIndex } = useCourseIndex();
  const units = index?.units ?? NO_UNITS;
  const tiers = course.tiers;
  const [selectedTier, setSelectedTier] = useState("");
  const [query, setQuery] = useState("");
  const [refreshing, setRefreshing] = useState(false);
  const deferredQuery = useDeferredValue(query);
  const list = useRef<FlatList<UnitOverview>>(null);

  // These depend on `progress`, whose identity only changes when events do —
  // not on the provider's 30 s clock (M-05).
  const done = useMemo(() => new Set(progress.completedLessonIds), [progress.completedLessonIds]);
  const playable = useMemo(() => playableLessonIds(units, progress.completedLessonIds, {
    tiers, unlockedTierIds: progress.unlockedTierIds,
  }), [units, tiers, progress.completedLessonIds, progress.unlockedTierIds]);
  const next = useMemo(() => findNextLesson(units, progress.completedLessonIds, {
    tiers, unlockedTierIds: progress.unlockedTierIds,
  }, selectedTier || undefined), [units, tiers, progress.completedLessonIds, progress.unlockedTierIds, selectedTier]);
  const tracks = useMemo(() => tierStatuses(units, progress.completedLessonIds, { tiers, unlockedTierIds: progress.unlockedTierIds }), [units, tiers, progress.completedLessonIds, progress.unlockedTierIds]);
  const positions = useMemo(() => unitPositions(units), [units]);
  // built on the first search, then kept for the life of the screen (M-06)
  const [searchIndex] = useState(lazySearchIndex);

  // re-read every render: the provider's 30 s clock re-renders this screen
  const now = Date.now();
  const hearts = regenerate(progress.hearts, now).hearts;
  const nextHeart = hearts <= 0 ? msUntilNextHeart(progress.hearts, now) : null;
  const streak = displayStreak(progress.streak, localDayKey(now, deviceTz()));
  const level = levelForXp(progress.xpTotal);
  // exact exercise ids are resolved lazily when review starts (stale ids are skipped there)
  const reviewable = progress.weakExerciseIds.length;
  const practiceTarget = reviewable > 0 ? REVIEW_LESSON_ID : progress.completedLessonIds.at(-1) ?? null;

  const activeTier = selectedTier || next?.unit.tier || tracks[0]?.tier.id;
  const terms = useMemo(() => searchTerms(deferredQuery), [deferredQuery]);
  const visibleUnits = useMemo(
    () => filterUnits(units, positions, () => searchIndex(units), activeTier, terms),
    [units, positions, searchIndex, activeTier, terms],
  );

  const open = useCallback((lessonId: string) => router.push(`/lesson/${lessonId}`), [router]);
  const renderUnit = useCallback(({ item }: { item: UnitOverview }) => (
    <UnitCard
      unit={item}
      position={positions.get(item.id) ?? 0}
      tierTitle={tierTitle(item.tier)}
      tierAccent={tierColor(course.tiers, item.tier, colors)}
      done={done}
      playable={playable}
      nextLessonId={next?.lesson.id}
      onOpen={open}
    />
  ), [positions, colors, done, playable, next?.lesson.id, open]);

  const nextVisibleIndex = next ? visibleUnits.findIndex((unit) => unit.id === next.unit.id) : -1;
  const jumpToCurrent = () => {
    if (nextVisibleIndex < 0) return;
    list.current?.scrollToIndex({ index: nextVisibleIndex, viewPosition: 0, animated: true });
  };

  const onRefresh = async () => {
    setRefreshing(true);
    try {
      await syncNow();
      if (indexError) retryIndex();
    } finally {
      setRefreshing(false);
    }
  };

  const header = (
    <Header
      level={level}
      streak={streak}
      xp={progress.xpTotal}
      hearts={hearts}
      nextHeartMs={nextHeart}
      mode={mode}
      onWords={() => router.push("/words")}
      onStats={() => router.push("/stats")}
      onToggleTheme={toggle}
    />
  );

  if (indexError && !index) {
    return (
      <View style={styles.screen}>
        {header}
        <StateView kind="error" title="Could not load the course" body="Your progress is safe. Try again." action="Retry" onAction={retryIndex} />
      </View>
    );
  }
  if (!index) {
    return (
      <View style={styles.screen}>
        {header}
        <StateView kind="loading" label="Loading your course" />
      </View>
    );
  }

  const activeTrack = tracks.find((track) => track.tier.id === activeTier);
  return (
    <View style={styles.screen}>
      {header}
      {/* virtualized: the course is 2,850 units, far too many lesson rows to
          mount eagerly in a ScrollView on a mid-range phone */}
      <FlatList
        ref={list}
        data={visibleUnits}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        keyExtractor={(u) => u.id}
        renderItem={renderUnit}
        contentContainerStyle={[styles.container, { paddingBottom: insets.bottom + spacing.md, paddingLeft: insets.left + spacing.md, paddingRight: insets.right + spacing.md }]}
        initialNumToRender={6}
        maxToRenderPerBatch={6}
        windowSize={7}
        updateCellsBatchingPeriod={50}
        removeClippedSubviews
        onScrollToIndexFailed={({ index: target, averageItemLength }) => {
          // variable-height rows: land near it, then retry once it is measured
          list.current?.scrollToOffset({ offset: averageItemLength * target, animated: false });
          requestAnimationFrame(() => list.current?.scrollToIndex({ index: target, viewPosition: 0, animated: true }));
        }}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} colors={[colors.primaryFill]} progressBackgroundColor={colors.bg} />
        }
        ListEmptyComponent={
          terms.length ? (
            <StateView kind="empty" emoji="🔍" title="No matching units" body="Try another topic, lesson or unit number." action="Clear search" onAction={() => setQuery("")} />
          ) : (
            <StateView kind="empty" title="No units in this track" />
          )
        }
        ListHeaderComponent={
          <View style={{ gap: spacing.md }}>
            <UpdateNotice />
            {!user && (
              <Text style={styles.muted}>
                Playing as guest —{" "}
                <Link href="/register" style={{ color: colors.accentText, fontWeight: "700" }} accessibilityRole="link">
                  create an account
                </Link>{" "}
                to back up progress.
              </Text>
            )}
            {user && needsRelogin && (
              <Pressable accessibilityRole="button" onPress={() => router.push("/login")} style={styles.rowButton}>
                <Text style={[styles.muted, { color: colors.dangerText, fontWeight: "700", flex: 1 }]}>
                  Session expired — tap to log in again. Progress stays on this device until you do.
                </Text>
              </Pressable>
            )}
            {user && pendingCount > 0 && (
              <Text style={styles.muted} accessibilityLiveRegion="polite">{pendingCount} change(s) waiting to sync…</Text>
            )}

            <ContinueHero
              next={next}
              started={progress.lessonsCompleted > 0}
              streak={streak}
              outOfHearts={hearts <= 0 && next !== null && !done.has(next.lesson.id)}
              practiceTarget={practiceTarget}
              nextHeart={formatNextHeart(nextHeart)}
              onOpen={open}
            />
            {nextVisibleIndex >= 3 ? (
              <Pressable style={styles.btnGhost} accessibilityRole="button" onPress={jumpToCurrent}>
                <Text style={styles.btnGhostText}>Jump to current unit</Text>
              </Pressable>
            ) : null}

            {reviewable > 0 && (
              <Pressable
                style={[styles.card, { flexDirection: "row", alignItems: "center", gap: spacing.sm }]}
                onPress={() => open(REVIEW_LESSON_ID)}
                accessibilityRole="button"
                accessibilityLabel={`Review your mistakes: ${reviewable} exercise${reviewable > 1 ? "s" : ""}, plus ${PRACTICE_XP} XP and one heart`}
              >
                <Text style={{ fontSize: 28 }} importantForAccessibility="no">🧹</Text>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.body, { fontWeight: "800" }]}>Review your mistakes</Text>
                  <Text style={styles.muted}>
                    {reviewable} exercise{reviewable > 1 ? "s" : ""} to practice · +{PRACTICE_XP} XP · +1 ❤️
                  </Text>
                </View>
                <Text style={[styles.body, { color: colors.primaryText, fontWeight: "800" }]} importantForAccessibility="no">Review ›</Text>
              </Pressable>
            )}

            <Text style={styles.subtitle} accessibilityRole="header">Explore your course</Text>
            <TrackSelector tracks={tracks} activeTier={activeTier} onSelect={setSelectedTier} />
            {activeTrack?.unlocked === false && (
              <Pressable style={styles.btnPrimary} accessibilityRole="button" accessibilityHint="Asks before unlocking this track"
                onPress={() => Alert.alert("Start this track?", "Earlier lessons stay available. Your XP, streak and hearts stay the same.", [
                  { text: "Cancel", style: "cancel" },
                  { text: "Start here", onPress: () => { if (activeTier) addEvents([{ id: newEventId(), type: "tier_started", occurredAt: Date.now(), tierId: activeTier }]); } },
                ])}>
                <Text style={styles.btnPrimaryText}>Start this track</Text>
              </Pressable>
            )}
            <TextInput
              accessibilityLabel="Search units"
              value={query}
              onChangeText={setQuery}
              autoCorrect={false}
              returnKeyType="search"
              clearButtonMode="while-editing"
              placeholder="Search topics, lessons or unit number"
              placeholderTextColor={colors.textMuted}
              style={styles.input}
            />
            <Text style={styles.muted} accessibilityLiveRegion="polite">
              {visibleUnits.length} units{terms.length ? " matching your search" : " in this track"}
            </Text>
            {query ? (
              <Pressable accessibilityRole="button" onPress={() => setQuery("")} style={styles.btnGhost}>
                <Text style={styles.btnGhostText}>Clear search</Text>
              </Pressable>
            ) : null}
          </View>
        }
        ListFooterComponent={
          user ? (
            <Pressable style={styles.btnGhost} accessibilityRole="button" onPress={logout}>
              <Text style={styles.btnGhostText}>Log out ({user.email})</Text>
            </Pressable>
          ) : (
            <Pressable style={styles.btnGhost} accessibilityRole="button" onPress={() => router.push("/login")}>
              <Text style={styles.btnGhostText}>Log in</Text>
            </Pressable>
          )
        }
      />
    </View>
  );
}
