import { useState } from "react";
import {
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";

import { isGoogleSignInConfigured } from "../../data/firebase/authRepository";
import { useFriendStore } from "../../state/friendStore";
import { usePuzzleStore } from "../../state/puzzleStore";
import { useUserStore } from "../../state/userStore";
import { AppButton } from "../components/AppPrimitives";
import { triggerTapHaptic } from "../feedback/haptics";
import { useThemePalette } from "../theme/themePalette";

interface LoginScreenProps {
  onLoginSuccess: () => void;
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

export function LoginScreen({ onLoginSuccess }: Readonly<LoginScreenProps>) {
  const palette = useThemePalette();

  const signIn = useUserStore((state) => state.signIn);
  const signInWithEmail = useUserStore((state) => state.signInWithEmail);
  const createAccountWithEmail = useUserStore((state) => state.createAccountWithEmail);
  const setCurrentUserId = usePuzzleStore((state) => state.setCurrentUserId);
  const syncFriends = useFriendStore((state) => state.syncFriends);

  const [authError, setAuthError] = useState<string | null>(null);
  const [pendingAction, setPendingAction] = useState<AuthAction | null>(null);
  const [loginView, setLoginView] = useState<LoginView>("options");
  const [emailInput, setEmailInput] = useState("");
  const [passwordInput, setPasswordInput] = useState("");

  const isSigningIn = pendingAction !== null;
  const googleConfigured = isGoogleSignInConfigured();

  const completeLogin = async (
    runner: () => Promise<Awaited<ReturnType<typeof signIn>>>,
  ): Promise<void> => {
    const user = await runner();
    if (!user) {
      throw new Error("Authentication failed");
    }

    setCurrentUserId(user.id);
    if (!user.isAnonymous) {
      await syncFriends(user.id);
    }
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

    if (!isValidEmail(normalizedEmail)) {
      setAuthError("Enter a valid email address.");
      return;
    }

    if (!isValidPassword(password)) {
      setAuthError("Password must be at least 6 characters.");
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
      setAuthError(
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
    setLoginView("options");
  };

  return (
    <View style={[styles.safeArea, { backgroundColor: palette.background }]}>
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        style={styles.keyboardView}
      >
        <Pressable style={{ flex: 1 }} onPress={Keyboard.dismiss} accessible={false}>
          <View style={styles.content}>
            <View style={styles.hero}>
              <Text style={[styles.title, { color: palette.accentStrong }]}>Summa</Text>
              <Text style={[styles.subtitle, { color: palette.accentSecondary }]}>
                A math sudoku game
              </Text>
            </View>

            <View style={styles.actionContainer}>
              {authError ? (
                <Text style={[styles.errorText, { color: palette.danger }]}>{authError}</Text>
              ) : null}

              {loginView === "options" ? (
                <View style={styles.buttonStack}>
                  <View style={styles.buttonRow}>
                    <AppButton
                      label={!googleConfigured ? "Google Setup Needed" : "Continue with Google"}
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
                    { borderColor: palette.accentSecondary, backgroundColor: palette.surface },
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
                    onChangeText={setEmailInput}
                    keyboardType="email-address"
                    autoCapitalize="none"
                    autoCorrect={false}
                    textContentType="emailAddress"
                    returnKeyType="done"
                    onSubmitEditing={() => Keyboard.dismiss()}
                  />
                  <TextInput
                    style={[
                      styles.input,
                      {
                        borderColor: palette.border,
                        backgroundColor: palette.background,
                        color: palette.textPrimary,
                      },
                    ]}
                    placeholder="password"
                    placeholderTextColor={palette.textSecondary}
                    value={passwordInput}
                    onChangeText={setPasswordInput}
                    autoCapitalize="none"
                    autoCorrect={false}
                    secureTextEntry
                    textContentType="password"
                    returnKeyType="done"
                    onSubmitEditing={() => Keyboard.dismiss()}
                  />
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
                        disabled={isSigningIn || !emailReady}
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
              <Pressable
                onPress={() => {
                  triggerTapHaptic();
                  showOptions();
                }}
                style={[
                  styles.backButton,
                  { borderColor: palette.border, backgroundColor: palette.surface },
                ]}
              >
                <Text style={[styles.backIcon, { color: palette.textPrimary }]}>{"<"}</Text>
                <Text style={[styles.backLabel, { color: palette.textPrimary }]}>Back</Text>
              </Pressable>
            ) : null}
          </View>
        </Pressable>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  keyboardView: {
    flex: 1,
  },
  content: {
    flex: 1,
    paddingHorizontal: 22,
    paddingTop: 56,
    paddingBottom: 40,
    justifyContent: "space-between",
    gap: 24,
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
  helperText: {
    fontSize: 12,
    fontWeight: "600",
    textAlign: "center",
    lineHeight: 18,
  },
  backButton: {
    marginTop: "auto",
    height: 56,
    borderWidth: 1,
    borderRadius: 0,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
  },
  backIcon: {
    fontSize: 22,
    fontWeight: "900",
    lineHeight: 24,
  },
  backLabel: {
    fontSize: 17,
    fontWeight: "800",
    textTransform: "uppercase",
    letterSpacing: 1.1,
  },
});
