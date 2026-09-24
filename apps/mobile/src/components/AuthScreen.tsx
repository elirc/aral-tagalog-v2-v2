import { Link, useRouter } from "expo-router";
import { useRef, useState } from "react";
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, Text, TextInput, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { api } from "@/lib/api";
import { deviceTz, useProgress } from "@/lib/progress";
import { spacing, useTheme } from "@/theme";

export function AuthScreen({ mode }: { mode: "login" | "register" }) {
  const router = useRouter();
  const { colors, styles } = useTheme();
  const { adoptAuth } = useProgress();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const passwordRef = useRef<TextInput>(null);
  const register = mode === "register";

  const submit = async () => {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      const tokens =
        mode === "register" ? await api.register(email, password, deviceTz()) : await api.login(email, password);
      await adoptAuth(tokens);
      router.dismissTo("/");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong");
      setBusy(false);
    }
  };

  return (
    <SafeAreaView style={styles.screen}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <ScrollView keyboardShouldPersistTaps="handled">
        <View style={[styles.card, { margin: spacing.md, gap: spacing.sm }]}>
        <Text style={styles.subtitle} accessibilityRole="header">{register ? "Create your account" : "Welcome back"}</Text>
        {mode === "register" && (
          <Text style={styles.muted}>Your guest progress carries over automatically.</Text>
        )}
        <TextInput
          style={styles.input}
          accessibilityLabel="Email"
          placeholder="Email"
          placeholderTextColor={colors.textMuted}
          autoCapitalize="none"
          autoCorrect={false}
          keyboardType="email-address"
          textContentType={register ? "username" : "emailAddress"}
          autoComplete="email"
          returnKeyType="next"
          onSubmitEditing={() => passwordRef.current?.focus()}
          submitBehavior="submit"
          value={email}
          onChangeText={setEmail}
        />
        <TextInput
          ref={passwordRef}
          style={styles.input}
          accessibilityLabel={register ? "Password, 8 or more characters" : "Password"}
          placeholder={register ? "Password (8+ characters)" : "Password"}
          placeholderTextColor={colors.textMuted}
          secureTextEntry
          textContentType={register ? "newPassword" : "password"}
          autoComplete={register ? "new-password" : "current-password"}
          returnKeyType="go"
          onSubmitEditing={() => void submit()}
          value={password}
          onChangeText={setPassword}
        />
        {error && <Text style={[styles.body, { color: colors.dangerText }]} accessibilityRole="alert" accessibilityLiveRegion="polite">{error}</Text>}
        <Pressable
          style={[styles.btnPrimary, busy && styles.btnPrimaryDisabled]}
          disabled={busy}
          accessibilityRole="button"
          accessibilityLabel={register ? "Sign up" : "Log in"}
          accessibilityState={{ disabled: busy, busy }}
          onPress={submit}
        >
          <Text style={[styles.btnPrimaryText, busy && styles.btnPrimaryTextDisabled]}>{busy ? "…" : register ? "Sign up" : "Log in"}</Text>
        </Pressable>
        <Text style={styles.muted}>
          {mode === "register" ? (
            <>
              Already have an account? <Link href="/login" style={{ color: colors.accentText, fontWeight: "700" }}>Log in</Link>
            </>
          ) : (
            <>
              New here? <Link href="/register" style={{ color: colors.accentText, fontWeight: "700" }}>Create an account</Link>
            </>
          )}
          </Text>
        </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
