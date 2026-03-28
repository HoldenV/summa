import { useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import type { AuthProvider } from "../../data/firebase/authRepository";
import { usePuzzleStore } from "../../state/puzzleStore";
import { useUserStore } from "../../state/userStore";
import { AppButton } from "../components/AppPrimitives";
import { useThemePalette } from "../theme/themePalette";

interface LoginScreenProps {
  onLoginSuccess: () => void;
}

export function LoginScreen({ onLoginSuccess }: Readonly<LoginScreenProps>) {
  const palette = useThemePalette();

  const signIn = useUserStore((state) => state.signIn);
  const setCurrentUserId = usePuzzleStore((state) => state.setCurrentUserId);

  const [authError, setAuthError] = useState<string | null>(null);
  const [signingInProvider, setSigningInProvider] = useState<AuthProvider | null>(null);

  const isSigningIn = signingInProvider !== null;

  const handleSignIn = async (provider: AuthProvider) => {
    setAuthError(null);
    setSigningInProvider(provider);

    try {
      const user = await signIn(provider);
      if (user) {
        setCurrentUserId(user.id);
        onLoginSuccess();
      } else {
        setAuthError("Sign in failed. Please try again.");
        setSigningInProvider(null);
      }
    } catch {
      setAuthError("An unexpected error occurred.");
      setSigningInProvider(null);
    }
  };

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: palette.background }]}>
      <View style={styles.content}>
        <View style={styles.hero}>
          <Text style={[styles.title, { color: palette.textPrimary }]}>Summa</Text>
          <Text style={[styles.subtitle, { color: palette.textSecondary }]}>
            Sign in to save progress and compete on the leaderboard
          </Text>
        </View>

        <View style={styles.actionContainer}>
          {authError && (
            <Text style={[styles.errorText, { color: palette.danger }]}>{authError}</Text>
          )}

          <View style={styles.buttonStack}>
            <AppButton
              label={signingInProvider === "apple" ? "Signing In..." : "Continue with Apple"}
              onPress={() => handleSignIn("apple")}
              palette={palette}
              kind="primary"
              disabled={isSigningIn}
            />
            <AppButton
              label={signingInProvider === "google" ? "Signing In..." : "Continue with Google"}
              onPress={() => handleSignIn("google")}
              palette={palette}
              kind="primary"
              disabled={isSigningIn}
            />
            <AppButton
              label="Continue as Guest"
              onPress={() => handleSignIn("guest")}
              palette={palette}
              kind="secondary"
              disabled={isSigningIn}
            />
          </View>
        </View>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  content: {
    flex: 1,
    paddingHorizontal: 22,
    paddingTop: 80,
    paddingBottom: 40,
    justifyContent: "space-between",
  },
  hero: {
    gap: 14,
  },
  title: {
    fontSize: 68,
    fontWeight: "900",
    letterSpacing: 1.1,
    lineHeight: 74,
  },
  subtitle: {
    fontSize: 22,
    fontWeight: "600",
    lineHeight: 28,
  },
  actionContainer: {
    gap: 16,
  },
  errorText: {
    fontSize: 14,
    fontWeight: "700",
    textAlign: "center",
  },
  buttonStack: {
    height: 180, // give finite height for flex: 1 children
    gap: 12,
  },
});
