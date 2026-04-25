import { useState } from "react";
import { Keyboard, Pressable, StyleSheet, Text, TextInput, View } from "react-native";

import { isGoogleSignInConfigured } from "../../data/firebase/authRepository";
import { useAppSettingsStore } from "../../state/appSettingsStore";
import { usePuzzleStore } from "../../state/puzzleStore";
import { useUserStore } from "../../state/userStore";
import { useUserStatsStore } from "../../state/userStatsStore";
import {
  AppBackButton,
  AppBrandHeader,
  AppButton,
  ScreenLayout,
} from "../components/AppPrimitives";
import { type ThemePalette, useThemePalette } from "../theme/themePalette";

interface LoginScreenProps {
  onLoginSuccess: () => void;
  showBrandHeader?: boolean;
}

type AuthAction = "google" | "guest" | "email-sign-in" | "email-create";
type LoginView = "options" | "email";

function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

function isValidPassword(password: string): boolean {
  return password.length >= 6;
}

interface PasswordInputRowProps {
  palette: ThemePalette;
  value: string;
  onChangeText: (value: string) => void;
  onSubmitEditing: () => void;
}

function PasswordInputRow({
  palette,
  value,
  onChangeText,
  onSubmitEditing,
}: Readonly<PasswordInputRowProps>) {
  const [showPassword, setShowPassword] = useState(false);

  return (
    <View
      style={[
        styles.passwordInputRow,
        {
          borderColor: palette.border,
          backgroundColor: palette.background,
        },
      ]}
    >
      <TextInput
        style={[styles.passwordInputField, { color: palette.textPrimary }]}
        placeholder="password"
        placeholderTextColor={palette.textSecondary}
        value={value}
        onChangeText={onChangeText}
        autoCapitalize="none"
        autoCorrect={false}
        secureTextEntry={!showPassword}
        textContentType="password"
        returnKeyType="done"
        onSubmitEditing={onSubmitEditing}
      />
      <Pressable
        onPress={() => setShowPassword((currentValue) => !currentValue)}
        hitSlop={8}
        accessibilityRole="button"
        accessibilityLabel={showPassword ? "Hide password" : "Show password"}
      >
        <Text style={[styles.passwordToggle, { color: palette.textSecondary }]}>
          {showPassword ? "Hide" : "Show"}
        </Text>
      </Pressable>
    </View>
  );
}

function renderBrandHeader(showBrandHeader: boolean, palette: ThemePalette) {
  if (showBrandHeader) {
    return <AppBrandHeader palette={palette} />;
  }

  return <View style={styles.brandHeaderSpacer} />;
}

export function LoginScreen({
  onLoginSuccess,
  showBrandHeader = true,
}: Readonly<LoginScreenProps>) {
  const palette = useThemePalette();

  const signIn = useUserStore((state) => state.signIn);
  const signInWithEmail = useUserStore((state) => state.signInWithEmail);
  const createAccountWithEmail = useUserStore((state) => state.createAccountWithEmail);
  const refreshSettingsFromCloud = useAppSettingsStore((state) => state.refreshFromCloud);
  const setCurrentUserId = usePuzzleStore((state) => state.setCurrentUserId);
  const syncPendingGameData = usePuzzleStore((state) => state.syncPendingGameData);
  const pendingScores = usePuzzleStore((state) => state.pendingScores);
  const hydrateUserStats = useUserStatsStore((state) => state.hydrate);
  const refreshUserStatsFromCloud = useUserStatsStore((state) => state.refreshFromCloud);

  const [authError, setAuthError] = useState<string | null>(null);
  const [emailError, setEmailError] = useState<string | null>(null);
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [emailAuthError, setEmailAuthError] = useState<string | null>(null);
  const [pendingAction, setPendingAction] = useState<AuthAction | null>(null);
  const [loginView, setLoginView] = useState<LoginView>("options");
  const [emailInput, setEmailInput] = useState("");
  const [passwordInput, setPasswordInput] = useState("");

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
    onLoginSuccess();
  };

  const handleProviderSignIn = async (action: "google" | "guest") => {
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

  const normalizedEmail = normalizeEmail(emailInput);
  const password = passwordInput;
  const emailReady = isValidEmail(normalizedEmail) && isValidPassword(password);

  const handleEmailAuth = async (action: "email-sign-in" | "email-create") => {
    setAuthError(null);
    setEmailError(null);
    setPasswordError(null);
    setEmailAuthError(null);

    if (!isValidEmail(normalizedEmail)) {
      setEmailError("Enter a valid email address.");
      return;
    }

    if (!isValidPassword(password)) {
      setPasswordError("Password must be at least 6 characters.");
      return;
    }

    setPendingAction(action);

    try {
      if (action === "email-sign-in") {
        await completeLogin(() => signInWithEmail(normalizedEmail, password));
      } else {
        await completeLogin(() => createAccountWithEmail(normalizedEmail, password));
      }
    } catch {
      setEmailAuthError(
        action === "email-sign-in"
          ? "Email sign-in failed. Check your credentials and try again."
          : "Could not create account. Try a different email or password.",
      );
    } finally {
      setPendingAction(null);
    }
  };

  const showOptions = () => {
    Keyboard.dismiss();
    setAuthError(null);
    setEmailError(null);
    setPasswordError(null);
    setEmailAuthError(null);
    setLoginView("options");
  };

  return (
    <ScreenLayout palette={palette} keyboardMode="overlay" contentContainerStyle={styles.content}>
      {renderBrandHeader(showBrandHeader, palette)}

      <View
        style={[
          styles.actionContainer,
          loginView === "email" ? styles.actionContainerEmail : styles.actionContainerOptions,
        ]}
      >
        {loginView === "options" && authError ? (
          <Text style={[styles.errorText, { color: palette.danger }]}>{authError}</Text>
        ) : null}

        {loginView === "options" ? (
          <View style={styles.buttonStack}>
            <View style={styles.buttonRow}>
              <AppButton
                label={googleButtonLabel}
                onPress={() => handleProviderSignIn("google")}
                palette={palette}
                kind="primary"
                disabled={isSigningIn || !googleConfigured}
                isLoading={isSigningIn && pendingAction === "google"}
                style={{ flex: 1 }}
              />
            </View>
            <View style={styles.buttonRow}>
              <AppButton
                label="Continue with Email"
                onPress={() => {
                  setAuthError(null);
                  setEmailError(null);
                  setPasswordError(null);
                  setEmailAuthError(null);
                  setLoginView("email");
                }}
                palette={palette}
                disabled={isSigningIn}
                style={{ flex: 1 }}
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
        ) : (
          <View
            style={[
              styles.inputPanel,
              { borderColor: palette.border, backgroundColor: palette.background },
            ]}
          >
            <Text style={[styles.panelLabel, { color: palette.textSecondary }]}>
              Email and Password
            </Text>
            <TextInput
              style={[
                styles.input,
                {
                  borderColor: palette.border,
                  backgroundColor: palette.background,
                  color: palette.textPrimary,
                },
              ]}
              placeholder="email@example.com"
              placeholderTextColor={palette.textSecondary}
              value={emailInput}
              onChangeText={(value) => {
                setEmailInput(value);
                if (emailError) {
                  setEmailError(null);
                }
                if (emailAuthError) {
                  setEmailAuthError(null);
                }
              }}
              keyboardType="email-address"
              autoCapitalize="none"
              autoCorrect={false}
              textContentType="emailAddress"
              returnKeyType="done"
              onSubmitEditing={() => Keyboard.dismiss()}
            />
            {emailError ? (
              <Text style={[styles.fieldErrorText, { color: palette.danger }]}>{emailError}</Text>
            ) : null}
            <PasswordInputRow
              palette={palette}
              value={passwordInput}
              onChangeText={(value) => {
                setPasswordInput(value);
                if (passwordError) {
                  setPasswordError(null);
                }
                if (emailAuthError) {
                  setEmailAuthError(null);
                }
              }}
              onSubmitEditing={() => Keyboard.dismiss()}
            />
            {passwordError ? (
              <Text style={[styles.fieldErrorText, { color: palette.danger }]}>
                {passwordError}
              </Text>
            ) : null}
            {emailAuthError ? (
              <Text style={[styles.fieldErrorText, { color: palette.danger }]}>
                {emailAuthError}
              </Text>
            ) : null}
            <View style={styles.buttonStack}>
              <View style={styles.buttonRow}>
                <AppButton
                  label="Sign In"
                  onPress={() => handleEmailAuth("email-sign-in")}
                  palette={palette}
                  disabled={isSigningIn || !emailReady}
                  isLoading={isSigningIn && pendingAction === "email-sign-in"}
                  style={{ flex: 1 }}
                />
              </View>
              <View style={styles.buttonRow}>
                <AppButton
                  label="Create Account"
                  onPress={() => handleEmailAuth("email-create")}
                  palette={palette}
                  kind="primary"
                  disabled={isSigningIn}
                  isLoading={isSigningIn && pendingAction === "email-create"}
                  style={{ flex: 1 }}
                />
              </View>
            </View>
          </View>
        )}

        {!googleConfigured && loginView === "options" ? (
          <Text style={[styles.helperText, { color: palette.textSecondary }]}>
            Add `EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID` to enable Google sign-in.
          </Text>
        ) : null}
      </View>

      {loginView === "email" ? (
        <AppBackButton onPress={showOptions} palette={palette} style={styles.backButton} />
      ) : null}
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
  brandHeaderSpacer: {
    height: 100,
  },
  actionContainer: {
    flex: 1,
    gap: 16,
  },
  actionContainerOptions: {
    justifyContent: "flex-end",
  },
  actionContainerEmail: {
    justifyContent: "center",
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
  inputPanel: {
    borderWidth: 1,
    borderRadius: 0,
    paddingHorizontal: 14,
    paddingVertical: 14,
    gap: 12,
  },
  panelLabel: {
    fontSize: 12,
    fontWeight: "800",
    letterSpacing: 1.1,
    textTransform: "uppercase",
  },
  input: {
    borderWidth: 1,
    borderRadius: 0,
    height: 52,
    paddingHorizontal: 16,
    fontSize: 16,
    fontWeight: "700",
  },
  passwordInputRow: {
    borderWidth: 1,
    borderRadius: 0,
    height: 52,
    paddingHorizontal: 16,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  passwordInputField: {
    flex: 1,
    height: "100%",
    fontSize: 16,
    fontWeight: "700",
    paddingVertical: 0,
  },
  passwordToggle: {
    fontSize: 12,
    fontWeight: "800",
    letterSpacing: 0.6,
    textTransform: "uppercase",
  },
  helperText: {
    fontSize: 12,
    fontWeight: "600",
    textAlign: "center",
    lineHeight: 18,
  },
  backButton: {
    marginTop: "auto",
  },
});
