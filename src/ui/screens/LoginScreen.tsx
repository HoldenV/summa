import { useState } from "react";
import { StyleSheet, Text, View, useWindowDimensions } from "react-native";

import { isGoogleSignInConfigured, type AuthOutcome } from "../../data/firebase/authRepository";
import { useAppSettingsStore } from "../../state/appSettingsStore";
import { usePuzzleStore } from "../../state/puzzleStore";
import { useUserStore } from "../../state/userStore";
import { useUserStatsStore } from "../../state/userStatsStore";
import { AppBrandHeader, AppButton, ScreenLayout } from "../components/AppPrimitives";
import { useThemePalette } from "../theme/themePalette";

interface LoginScreenProps {
  onLoginSuccess: (result: AuthOutcome) => Promise<void> | void;
}
type AuthAction = "google" | "guest" | "apple";

export function LoginScreen({ onLoginSuccess }: Readonly<LoginScreenProps>) {
  const { height } = useWindowDimensions();
  const compactLayout = height < 780;
  const palette = useThemePalette();

  const signIn = useUserStore((state) => state.signIn);
  const refreshSettingsFromCloud = useAppSettingsStore((state) => state.refreshFromCloud);
  const setCurrentUserId = usePuzzleStore((state) => state.setCurrentUserId);
  const syncPendingGameData = usePuzzleStore((state) => state.syncPendingGameData);
  const pendingScores = usePuzzleStore((state) => state.pendingScores);
  const hydrateUserStats = useUserStatsStore((state) => state.hydrate);
  const refreshUserStatsFromCloud = useUserStatsStore((state) => state.refreshFromCloud);

  const [authError, setAuthError] = useState<string | null>(null);
  const [pendingAction, setPendingAction] = useState<AuthAction | null>(null);

  const isSigningIn = pendingAction !== null;
  const googleConfigured = isGoogleSignInConfigured();
  const googleButtonLabel = googleConfigured ? "Continue with Google" : "Google Setup Needed";

  const completeLogin = async (
    runner: () => Promise<Awaited<ReturnType<typeof signIn>>>,
  ): Promise<void> => {
    const user = await runner();
    if (!user) {
      throw new Error("Authentication failed");
    }

    const isNewUser = useUserStore.getState().lastAuthIsNew;
    const authOutcome: AuthOutcome = { profile: user, isNewUser };

    setCurrentUserId(user.id);
    await hydrateUserStats(user.id);
    if (!user.isAnonymous) {
      refreshSettingsFromCloud(user.id).catch(() => undefined);
      refreshUserStatsFromCloud(
        user.id,
        pendingScores.filter((score) => score.userId === user.id),
      ).catch(() => undefined);
    }
    syncPendingGameData().catch(() => undefined);
    await onLoginSuccess(authOutcome);
  };

  const handleProviderSignIn = async (action: AuthAction) => {
    setAuthError(null);
    setPendingAction(action);

    try {
      await completeLogin(() => signIn(action));
    } catch {
      setAuthError("Sign in failed. Please try again.");
    } finally {
      setPendingAction(null);
    }
  };

  return (
    <ScreenLayout
      palette={palette}
      keyboardMode="overlay"
      contentContainerStyle={compactLayout ? styles.contentCompact : styles.content}
    >
      <AppBrandHeader
        palette={palette}
        style={compactLayout ? styles.brandHeaderCompact : undefined}
        titleStyle={compactLayout ? styles.brandHeaderTitleCompact : undefined}
      />

      <View
        style={[
          styles.actionContainer,
          styles.actionContainerOptions,
          compactLayout ? styles.actionContainerCompact : undefined,
        ]}
      >
        {authError ? (
          <Text style={[styles.errorText, { color: palette.danger }]}>{authError}</Text>
        ) : null}

        <View style={styles.buttonStack}>
          <View style={styles.buttonRow}>
            <AppButton
              label={googleButtonLabel}
              onPress={() => handleProviderSignIn("google")}
              palette={palette}
              disabled={isSigningIn || !googleConfigured}
              isLoading={isSigningIn && pendingAction === "google"}
              iconName="logo-google"
              iconColor="#000000"
              labelStyle={{ color: "#000000" }}
              style={{ flex: 1, backgroundColor: "#FFFFFF", borderColor: "#DDDDDD" }}
            />
          </View>
          <View style={styles.buttonRow}>
            <AppButton
              label="Continue with Apple"
              onPress={() => handleProviderSignIn("apple")}
              palette={palette}
              disabled={isSigningIn}
              isLoading={isSigningIn && pendingAction === "apple"}
              iconName="logo-apple"
              iconColor="#FFFFFF"
              labelStyle={{ color: "#FFFFFF" }}
              style={{ flex: 1, backgroundColor: "#000000", borderColor: "#000000" }}
            />
          </View>
          <View style={styles.buttonRow}>
            <AppButton
              label="Continue as Guest"
              onPress={() => handleProviderSignIn("guest")}
              palette={palette}
              kind="secondary"
              disabled={isSigningIn}
              isLoading={isSigningIn && pendingAction === "guest"}
              style={{ flex: 1 }}
            />
          </View>
        </View>

        {googleConfigured ? null : (
          <Text style={[styles.helperText, { color: palette.textSecondary }]}>
            Add `EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID` to enable Google sign-in.
          </Text>
        )}
      </View>
    </ScreenLayout>
  );
}

const styles = StyleSheet.create({
  content: {
    flex: 1,
    paddingHorizontal: 24,
    paddingTop: 24,
    paddingBottom: 14,
  },
  contentCompact: {
    flex: 1,
    paddingHorizontal: 20,
    paddingTop: 18,
    paddingBottom: 12,
  },
  brandHeaderCompact: {
    marginBottom: 4,
  },
  brandHeaderTitleCompact: {
    fontSize: 56,
    lineHeight: 58,
  },
  actionContainer: {
    flex: 1,
    gap: 16,
  },
  actionContainerOptions: {
    justifyContent: "flex-end",
  },
  actionContainerCompact: {
    gap: 12,
  },
  errorText: {
    fontSize: 14,
    fontWeight: "700",
    textAlign: "center",
  },
  fieldErrorText: {
    fontSize: 12,
    fontWeight: "700",
    marginTop: -6,
  },
  buttonStack: {
    gap: 12,
  },
  buttonRow: {
    minHeight: 56,
  },

  helperText: {
    fontSize: 12,
    fontWeight: "600",
    textAlign: "center",
    lineHeight: 18,
  },
});
