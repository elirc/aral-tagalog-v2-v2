import { useDeferredValue, useEffect, useMemo, useState } from "react";
import { Pressable, SectionList, Text, TextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { normalizeSearch, type VocabEntry } from "@aral/core";
import { playAudio } from "@/lib/audio";
import { BackHeader } from "@/components/BackHeader";
import { StateView } from "@/components/StateView";
import { TagalogText } from "@/components/TagalogText";
import { loadVocabulary } from "@/lib/content";
import { font, spacing, useTheme } from "@/theme";

/**
 * Phrasebook: every vocab entry in the course, searchable, with audio.
 * Pure content view — no progress writes, works logged out. Mirrors the
 * web app's /words page.
 */
export default function WordsScreen() {
  const insets = useSafeAreaInsets();
  const { colors, styles } = useTheme();
  const [query, setQuery] = useState("");
  const deferredQuery = useDeferredValue(query);

  // the vocabulary is its own split file, read on first open (offline-safe: shipped)
  const [all, setAll] = useState<VocabEntry[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let active = true;
    setFailed(false);
    void loadVocabulary().then(({ vocab }) => {
      if (!active) return;
      // Reuse the collator instead of rebuilding locale options per comparison.
      const collator = new Intl.Collator("fil", { sensitivity: "base" });
      setAll(Object.values(vocab).sort((a, b) => collator.compare(a.lemma, b.lemma)));
    }).catch(() => { if (active) setFailed(true); });
    return () => { active = false; };
  }, [attempt]);
  const q = normalizeSearch(deferredQuery);
  const hasSearch = q.length > 0;
  const searchIndex = useMemo(() => hasSearch && all ? all.map((entry) => ({
    entry,
    text: normalizeSearch([entry.lemma, entry.translation, entry.notes].filter(Boolean).join(" ")),
  })) : [], [all, hasSearch]);
  const sections = useMemo(() => {
    if (q) {
      const terms = q.split(" ");
      const hits = searchIndex.filter(({ text }) => terms.every((term) => text.includes(term))).map(({ entry }) => entry);
      // no sections at all when nothing matches, so ListEmptyComponent shows
      return hits.length > 0 ? [{ title: "", data: hits }] : [];
    }
    // group by first letter for scannability (search results stay flat)
    const by = new Map<string, VocabEntry[]>();
    for (const v of all ?? []) {
      const letter = (v.lemma[0] ?? "#").toUpperCase();
      if (!by.has(letter)) by.set(letter, []);
      by.get(letter)!.push(v);
    }
    return [...by.entries()].map(([title, data]) => ({ title, data }));
  }, [q, all, searchIndex]);

  return (
    <View style={styles.screen}>
      <BackHeader
        title="Phrasebook"
        right={all ? <Text style={styles.muted}>{sections.reduce((count, section) => count + section.data.length, 0)} words</Text> : null}
      />

      {failed ? (
        <StateView kind="error" title="Could not load the phrasebook" body="Try again in a moment." action="Retry" onAction={() => setAttempt((n) => n + 1)} />
      ) : !all ? (
        <StateView kind="loading" label="Loading phrasebook" />
      ) : (
      <SectionList
        sections={sections}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        keyExtractor={(v) => v.id}
        stickySectionHeadersEnabled
        contentContainerStyle={{ padding: spacing.md, paddingLeft: insets.left + spacing.md, paddingRight: insets.right + spacing.md, paddingBottom: insets.bottom + spacing.xl }}
        ListHeaderComponent={
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder="Search Tagalog or English…"
            placeholderTextColor={colors.textMuted}
            accessibilityLabel="Search words"
            autoCorrect={false}
            returnKeyType="search"
            clearButtonMode="while-editing"
            style={[styles.input, { marginBottom: spacing.sm }]}
          />
        }
        ListEmptyComponent={
          <StateView kind="empty" emoji="🔍" title={`No matches for “${query}”`} body="Search in Tagalog or English." action="Clear search" onAction={() => setQuery("")} />
        }
        renderSectionHeader={({ section }) =>
          section.title ? (
            <Text
              accessibilityRole="header"
              style={{
                fontSize: font.sizeSm,
                fontWeight: "800",
                color: colors.textMuted,
                backgroundColor: colors.bgMuted,
                paddingVertical: spacing.xs,
              }}
            >
              {section.title}
            </Text>
          ) : null
        }
        renderItem={({ item }) => <WordRow entry={item} />}
      />
      )}
    </View>
  );
}

function WordRow({ entry }: { entry: VocabEntry }) {
  const [unavailable, setUnavailable] = useState(false);
  const listen = async () => { setUnavailable(false); try { setUnavailable(!await playAudio(entry.audio, entry.lemma)); } catch { setUnavailable(true); } };
  const { styles } = useTheme();
  return (
    <View
      style={[
        styles.card,
        {
          flexDirection: "row",
          alignItems: "center",
          gap: spacing.sm,
          padding: spacing.sm,
          marginBottom: spacing.sm,
        },
      ]}
    >
      <Pressable
        onPress={() => void listen()}
        accessibilityLabel={`Play audio for ${entry.lemma}`}
        accessibilityRole="button"
        style={[styles.iconButton, { padding: spacing.sm }]}
      >
        <Text style={{ fontSize: 20 }} importantForAccessibility="no">🔊</Text>
      </Pressable>
      <View style={{ flex: 1 }}>
        <TagalogText style={[styles.body, { fontWeight: "700" }]}>{entry.lemma}</TagalogText>
        <Text style={styles.muted}>{entry.translation}</Text>
        {unavailable && <Text accessibilityLiveRegion="polite" style={styles.muted}>Audio is unavailable on this device.</Text>}
        {entry.notes ? (
          <Text style={[styles.muted, { fontSize: font.sizeSm - 1, marginTop: 2 }]}>{entry.notes}</Text>
        ) : null}
      </View>
    </View>
  );
}
