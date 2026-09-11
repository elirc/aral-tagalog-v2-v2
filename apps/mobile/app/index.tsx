import { useDeferredValue, useMemo, useState } from "react";
import { Link, useRouter } from "expo-router";
import { ActivityIndicator, Alert, FlatList, Pressable, ScrollView, Text, TextInput, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import {
  findNextLesson,
  normalizeSearch,
  playableLessonIds,
  tierStatuses,
  displayStreak,
  levelForXp,
  localDayKey,
  MAX_HEARTS,
  PRACTICE_XP,
  regenerate,
  type UnitOverview,
} from "@aral/core";
import { course, useCourseIndex } from "@/lib/content";
import { deviceTz, newEventId, useProgress } from "@/lib/progress";
import { radii, spacing, useTheme } from "@/theme";

const NO_UNITS: UnitOverview[] = [];

/** Display name of a unit's difficulty tier, or null in a flat bundle. */
function tierTitle(tierId: string | undefined): string | null {
  if (!tierId) return null;
  return course.tiers?.find((t) => t.id === tierId)?.title ?? null;
}

export default function CourseMapScreen() {
  const router = useRouter();
  const { colors, styles, toggle } = useTheme();
  const { progress, user, logout, pendingCount, needsRelogin, addEvents } = useProgress();
  // the unit index is read on demand, not parsed at launch; gate the map on it
  const { index, error: indexError, retry: retryIndex } = useCourseIndex();
  const units = index?.units ?? NO_UNITS;
  const tiers = course.tiers;
  const [selectedTier, setSelectedTier] = useState("");
  const [query, setQuery] = useState("");
  const deferredQuery = useDeferredValue(query);
  const done = useMemo(() => new Set(progress.completedLessonIds), [progress.completedLessonIds]);
  const playable = useMemo(() => playableLessonIds(units, progress.completedLessonIds, {
    tiers, unlockedTierIds: progress.unlockedTierIds,
  }), [units, tiers, progress.completedLessonIds, progress.unlockedTierIds]);
  const now = Date.now();
  const hearts = regenerate(progress.hearts, now).hearts;
  const streak = displayStreak(progress.streak, localDayKey(now, deviceTz()));
  const level = levelForXp(progress.xpTotal);
  // exact exercise ids are resolved lazily when review starts (stale ids are skipped there)
  const reviewable = progress.weakExerciseIds.length;

  const next = useMemo(() => findNextLesson(units, progress.completedLessonIds, {
    tiers, unlockedTierIds: progress.unlockedTierIds,
  }, selectedTier || undefined), [units, tiers, progress.completedLessonIds, progress.unlockedTierIds, selectedTier]);
  const tracks = useMemo(() => tierStatuses(units, progress.completedLessonIds, { tiers, unlockedTierIds: progress.unlockedTierIds }), [units, tiers, progress.completedLessonIds, progress.unlockedTierIds]);
  const activeTier = selectedTier || next?.unit.tier || tracks[0]?.tier.id;
  const searchTerms = useMemo(() => normalizeSearch(deferredQuery).split(" ").filter(Boolean), [deferredQuery]);
  const hasSearch = searchTerms.length > 0;
  // Build the search index only when needed, then reuse it while typing.
  const unitSearch = useMemo(() => hasSearch ? units.map((unit, i) =>
    normalizeSearch([unit.title, unit.description, String(i + 1), ...unit.lessons.map((lesson) => lesson.title)].filter(Boolean).join(" ")),
  ) : [], [units, hasSearch]);
  const visibleUnits = useMemo(() => units.filter((unit, i) =>
    (!activeTier || unit.tier === activeTier) && searchTerms.every((term) => unitSearch[i]?.includes(term))),
  [units, unitSearch, activeTier, searchTerms]);

  const renderUnit = ({ item: unit }: { item: UnitOverview }) => (
    <View style={styles.card}>
      {tierTitle(unit.tier) ? (
        <Text style={[styles.muted, { fontWeight: "800", textTransform: "uppercase", fontSize: 12 }]}>
          {tierTitle(unit.tier)}
        </Text>
      ) : null}
      <Text style={styles.subtitle}>
        Unit {units.indexOf(unit) + 1}: {unit.title}
      </Text>
      {unit.description ? (
        <Text style={[styles.muted, { marginBottom: spacing.sm }]}>{unit.description}</Text>
      ) : null}
      {unit.tip ? (
        <View
          style={{
            flexDirection: "row",
            gap: spacing.sm,
            backgroundColor: colors.accentSoft,
            borderRadius: radii.md,
            padding: spacing.sm,
            marginBottom: spacing.sm,
          }}
        >
          <Text>💡</Text>
          <Text style={[styles.muted, { flex: 1, color: colors.text }]}>{unit.tip}</Text>
        </View>
      ) : null}
      {unit.lessons.map((lesson) => {
        const isDone = done.has(lesson.id);
        const isNext = lesson.id === next?.lesson.id;
        // Derive access once per progress snapshot instead of scanning the
        // full course for every visible lesson. The route checks access again.
        const locked = !playable.has(lesson.id);
        return (
          <View
            key={lesson.id}
            style={{
              flexDirection: "row",
              alignItems: "center",
              gap: spacing.sm,
              paddingVertical: spacing.sm,
              borderTopWidth: 1,
              borderTopColor: colors.border,
            }}
          >
            <View
              style={{
                width: 40,
                height: 40,
                borderRadius: 20,
                alignItems: "center",
                justifyContent: "center",
                backgroundColor: isDone ? colors.warning : isNext ? colors.primaryFill : colors.border,
              }}
            >
              <Text style={{ color: "#fff", fontWeight: "800" }}>{isDone ? "★" : isNext ? "▶" : "🔒"}</Text>
            </View>
            <Text style={[styles.body, { fontWeight: "600", flex: 1 }]}>{lesson.title}</Text>
            {!locked && (
              <Pressable
                style={[styles.btnPrimary, { paddingVertical: 8, paddingHorizontal: 16 }]}
                onPress={() => router.push(`/lesson/${lesson.id}`)}
              >
                <Text style={styles.btnPrimaryText}>{isDone ? "Practice" : "Start"}</Text>
              </Pressable>
            )}
          </View>
        );
      })}
    </View>
  );

  return (
    <SafeAreaView style={styles.screen} edges={["top"]}>
      <View
        style={{
          flexDirection: "row",
          flexWrap: "wrap",
          alignItems: "center",
          paddingHorizontal: spacing.md,
          paddingVertical: spacing.sm,
          backgroundColor: colors.bg,
          borderBottomWidth: 2,
          borderBottomColor: colors.border,
          gap: spacing.md,
        }}
      >
        <Text style={{ fontSize: 22, fontWeight: "800", color: colors.primary }}>Aral</Text>
        <View
          style={{
            backgroundColor: colors.primaryFill,
            borderRadius: radii.pill,
            paddingHorizontal: 8,
            paddingVertical: 2,
          }}
        >
          <Text style={{ color: "#fff", fontWeight: "800", fontSize: 12 }}>Lv {level}</Text>
        </View>
        <View style={{ flex: 1 }} />
        <Text style={{ fontWeight: "700", color: colors.text }}>🔥 {streak}</Text>
        <Text style={{ fontWeight: "700", color: colors.warningText }}>⚡ {progress.xpTotal}</Text>
        <Text style={{ fontWeight: "700", color: colors.heart }}>
          ❤️ {hearts}/{MAX_HEARTS}
        </Text>
        <Pressable onPress={() => router.push("/words")} accessibilityLabel="open phrasebook">
          <Text style={{ fontSize: 20 }}>📖</Text>
        </Pressable>
        <Pressable onPress={() => router.push("/stats")} accessibilityLabel="view stats">
          <Text style={{ fontSize: 20 }}>📊</Text>
        </Pressable>
        <Pressable onPress={toggle} accessibilityLabel="toggle dark mode">
          <Text style={{ fontSize: 20 }}>🌓</Text>
        </Pressable>
      </View>

      {indexError && !index ? (
        <View style={[styles.card, { margin: spacing.md, alignItems: "center", gap: spacing.sm }]}>
          <Text style={styles.subtitle}>Could not load the course</Text>
          <Pressable style={styles.btnPrimary} accessibilityRole="button" onPress={retryIndex}>
            <Text style={styles.btnPrimaryText}>Retry</Text>
          </Pressable>
        </View>
      ) : !index ? (
        <View style={{ padding: spacing.xl, alignItems: "center" }} accessibilityRole="progressbar" accessibilityLabel="Loading your course">
          <ActivityIndicator color={colors.primary} />
        </View>
      ) : (
      /* virtualized: the course is 2,850 units, far too many lesson rows to
         mount eagerly in a ScrollView on a mid-range phone */
      <FlatList
        data={visibleUnits}
        keyboardShouldPersistTaps="handled"
        ListEmptyComponent={<Text style={[styles.muted, { padding: spacing.md }]}>No matching units. Try another topic or track.</Text>}
        keyExtractor={(u) => u.id}
        renderItem={renderUnit}
        contentContainerStyle={styles.container}
        initialNumToRender={4}
        windowSize={5}
        removeClippedSubviews
        ListHeaderComponent={
          <View style={{ gap: spacing.md }}>
            {!user && (
              <Text style={styles.muted}>
                Playing as guest —{" "}
                <Link href="/register" style={{ color: colors.accent }}>
                  create an account
                </Link>{" "}
                to back up progress.
              </Text>
            )}
            {user && needsRelogin && (
              <Pressable onPress={() => router.push("/login")}>
                <Text style={[styles.muted, { color: colors.danger, fontWeight: "700" }]}>
                  Session expired — tap to log in again. Progress stays on this device until you do.
                </Text>
              </Pressable>
            )}
            {user && pendingCount > 0 && (
              <Text style={styles.muted}>{pendingCount} change(s) waiting to sync…</Text>
            )}

            {/* one obvious next action, so a learner 30 units deep doesn't
                have to scroll the whole map to find where they left off */}
            {next ? (
              <View style={[styles.card, { gap: spacing.xs }]}>
                <Text style={styles.muted}>
                  {progress.lessonsCompleted > 0 ? "Jump back in" : "Start here"}
                </Text>
                <Text style={[styles.subtitle, { marginBottom: 0 }]}>{next.lesson.title}</Text>
                <Text style={styles.muted}>
                  Unit {next.unitIndex + 1} · {next.unit.title}
                  {streak > 0 ? ` · 🔥 ${streak}-day streak` : ""}
                </Text>
                <Pressable
                  style={[styles.btnPrimary, { marginTop: spacing.sm }]}
                  onPress={() => router.push(`/lesson/${next.lesson.id}`)}
                >
                  <Text style={styles.btnPrimaryText}>
                    {progress.lessonsCompleted > 0 ? "Continue" : "Start learning"} +{next.lesson.xp} XP
                  </Text>
                </Pressable>
              </View>
            ) : (
              <View style={[styles.card, { gap: spacing.xs }]}>
                <Text style={styles.muted}>Course complete</Text>
                <Text style={[styles.subtitle, { marginBottom: 0 }]}>You finished every lesson! 🏆</Text>
                <Text style={styles.muted}>Replay any lesson below to practice and earn hearts back.</Text>
              </View>
            )}

            <Text style={styles.subtitle}>Explore your course</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: spacing.sm }}>
              {tracks.map((track) => <Pressable key={track.tier.id} accessibilityRole="button" accessibilityState={{ selected: activeTier === track.tier.id }}
                style={[styles.btnGhost, activeTier === track.tier.id && { backgroundColor: colors.accentSoft }]} onPress={() => setSelectedTier(track.tier.id)}>
                <Text style={styles.btnGhostText}>{track.unlocked ? "" : "?? "}{track.tier.title}</Text>
              </Pressable>)}
            </ScrollView>
            {tracks.find((track) => track.tier.id === activeTier)?.unlocked === false && <Pressable style={styles.btnPrimary} accessibilityRole="button"
              onPress={() => Alert.alert("Start this track?", "Earlier lessons stay available. Your XP, streak and hearts stay the same.", [
                { text: "Cancel", style: "cancel" },
                { text: "Start here", onPress: () => { if (activeTier) addEvents([{ id: newEventId(), type: "tier_started", occurredAt: Date.now(), tierId: activeTier }]); } },
              ])}><Text style={styles.btnPrimaryText}>Start this track</Text></Pressable>}
            <TextInput accessibilityLabel="Search units" value={query} onChangeText={setQuery} autoCorrect={false}
              placeholder="Search topics, lessons or unit number" placeholderTextColor={colors.textMuted}
              style={{ backgroundColor: colors.bg, color: colors.text, borderWidth: 2, borderColor: colors.border, borderRadius: radii.md, padding: spacing.md }} />
            <Text style={styles.muted}>{visibleUnits.length} units{query ? " matching your search" : " in this track"}</Text>
            {query ? <Pressable accessibilityRole="button" onPress={() => setQuery("")} style={styles.btnGhost}><Text style={styles.btnGhostText}>Clear search</Text></Pressable> : null}
            {reviewable > 0 && (
              <Pressable
                style={[styles.card, { flexDirection: "row", alignItems: "center", gap: spacing.sm }]}
                onPress={() => router.push("/lesson/review")}
                accessibilityLabel="review your mistakes"
              >
                <Text style={{ fontSize: 28 }}>🧹</Text>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.body, { fontWeight: "800" }]}>Review your mistakes</Text>
                  <Text style={styles.muted}>
                    {reviewable} exercise{reviewable > 1 ? "s" : ""} to practice · +{PRACTICE_XP} XP · +1 ❤️
                  </Text>
                </View>
                <View style={[styles.btnPrimary, { paddingVertical: 8, paddingHorizontal: 16 }]}>
                  <Text style={styles.btnPrimaryText}>Review</Text>
                </View>
              </Pressable>
            )}
          </View>
        }
        ListFooterComponent={
          user ? (
            <Pressable style={styles.btnGhost} onPress={logout}>
              <Text style={styles.btnGhostText}>Log out ({user.email})</Text>
            </Pressable>
          ) : (
            <Pressable style={styles.btnGhost} onPress={() => router.push("/login")}>
              <Text style={styles.btnGhostText}>Log in</Text>
            </Pressable>
          )
        }
      />
      )}
    </SafeAreaView>
  );
}
