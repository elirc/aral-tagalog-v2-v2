import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { StyleSheet, useColorScheme } from "react-native";
import { font, type Palette } from "@aral/ui";
import { kvGet, kvSet } from "@/lib/storage";
import { elevation, hit, palettes, radii, spacing, tierColor, type } from "./tokens";

export { elevation, font, hit, radii, spacing, tierColor, type, type Palette };

export type ThemeMode = "light" | "dark";

/** kv key for the explicit preference; absent = follow the system scheme. */
const THEME_KEY = "theme";

function makeStyles(colors: Palette, mode: ThemeMode) {
  return StyleSheet.create({
    screen: { flex: 1, backgroundColor: colors.bgMuted },
    container: { padding: spacing.md, gap: spacing.md },
    card: {
      backgroundColor: colors.bg,
      borderWidth: 2,
      borderColor: colors.border,
      borderRadius: radii.lg,
      padding: spacing.md,
    },
    title: { ...type.xl, fontWeight: "800", color: colors.text },
    subtitle: { ...type.lg, fontWeight: "800", color: colors.text },
    sectionTitle: { ...type.xs, fontWeight: "800", letterSpacing: 0.5, textTransform: "uppercase", color: colors.textMuted },
    body: { ...type.md, color: colors.text },
    muted: { ...type.sm, color: colors.textMuted },
    prompt: { ...type.lg, fontWeight: "700", color: colors.text, marginBottom: spacing.md },
    btnPrimary: {
      // primaryFill is the green that keeps onFill text ≥4.5:1 in both palettes
      backgroundColor: colors.primaryFill,
      borderRadius: radii.md,
      minHeight: hit,
      paddingVertical: 12,
      paddingHorizontal: spacing.md,
      alignItems: "center",
      justifyContent: "center",
      borderBottomWidth: 4,
      borderBottomColor: colors.primaryDeep,
    },
    btnSmall: { paddingVertical: 8, paddingHorizontal: spacing.md },
    btnPrimaryDisabled: { backgroundColor: colors.border, borderBottomColor: colors.borderStrong },
    btnPrimaryText: { ...type.md, color: colors.onFill, fontWeight: "700", textAlign: "center" },
    btnPrimaryTextDisabled: { color: colors.textMuted },
    btnGhost: {
      borderWidth: 2,
      borderColor: colors.border,
      borderRadius: radii.md,
      minHeight: hit,
      paddingVertical: 10,
      paddingHorizontal: spacing.md,
      alignItems: "center",
      justifyContent: "center",
    },
    btnGhostText: { ...type.md, color: colors.textMuted, fontWeight: "700", textAlign: "center" },
    iconButton: { minWidth: hit, minHeight: hit, alignItems: "center", justifyContent: "center", borderRadius: radii.pill },
    rowButton: { minHeight: hit, flexDirection: "row", alignItems: "center", gap: spacing.sm },
    optionBtn: {
      backgroundColor: colors.bg,
      borderWidth: 2,
      borderBottomWidth: 4,
      borderColor: colors.border,
      borderRadius: radii.md,
      minHeight: hit,
      justifyContent: "center",
      paddingVertical: 10,
      paddingHorizontal: spacing.md,
    },
    optionSelected: { borderColor: colors.accent, backgroundColor: colors.accentSoft },
    optionText: { ...type.md, fontWeight: "600", color: colors.text },
    chipRow: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm },
    chip: {
      minHeight: hit,
      paddingHorizontal: spacing.md,
      borderRadius: radii.pill,
      borderWidth: 2,
      borderColor: colors.border,
      backgroundColor: colors.bg,
      flexDirection: "row",
      alignItems: "center",
      gap: spacing.xs,
    },
    chipSelected: { borderColor: colors.accent, backgroundColor: colors.accentSoft },
    chipText: { ...type.sm, fontWeight: "700", color: colors.text },
    statChip: {
      flexDirection: "row",
      alignItems: "center",
      gap: spacing.xs,
      paddingHorizontal: spacing.sm,
      paddingVertical: spacing.xs,
      borderRadius: radii.pill,
      backgroundColor: colors.bgMuted,
    },
    statChipText: { ...type.sm, fontWeight: "800" },
    sheet: {
      backgroundColor: colors.bg,
      borderTopWidth: 2,
      borderColor: colors.border,
      borderTopLeftRadius: radii.xl,
      borderTopRightRadius: radii.xl,
      padding: spacing.md,
      gap: spacing.sm,
      ...elevation("md", mode, colors),
    },
    skeleton: { backgroundColor: colors.border, borderRadius: radii.sm },
    input: {
      ...type.md,
      backgroundColor: colors.bg,
      color: colors.text,
      borderWidth: 2,
      borderColor: colors.borderInput,
      borderRadius: radii.md,
      minHeight: hit,
      paddingHorizontal: spacing.md,
      paddingVertical: 10,
    },
  });
}

export type AppStyles = ReturnType<typeof makeStyles>;

interface ThemeValue {
  colors: Palette;
  styles: AppStyles;
  mode: ThemeMode;
  toggle: () => void;
}

const ThemeContext = createContext<ThemeValue | null>(null);

export function ThemeProvider({ children }: { children: ReactNode }) {
  const system = useColorScheme();
  // explicit preference wins; absent = follow the device scheme
  const [pref, setPref] = useState<ThemeMode | null>(() => kvGet<ThemeMode>(THEME_KEY));
  const mode: ThemeMode = pref ?? (system === "dark" ? "dark" : "light");

  const toggle = useCallback(() => {
    const next: ThemeMode = mode === "dark" ? "light" : "dark";
    try { kvSet(THEME_KEY, next); } catch { /* preference not saved; still switch */ }
    setPref(next);
  }, [mode]);

  const palette = palettes[mode];
  const value = useMemo<ThemeValue>(
    () => ({ colors: palette, styles: makeStyles(palette, mode), mode, toggle }),
    [palette, mode, toggle],
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme(): ThemeValue {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error("useTheme must be used inside ThemeProvider");
  return ctx;
}
