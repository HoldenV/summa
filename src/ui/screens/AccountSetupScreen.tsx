import { useCallback, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";

import { isUsernameAvailable } from "../../data/firebase/authRepository";
import { useUserStore } from "../../state/userStore";
import { AppButton } from "../components/AppPrimitives";
import { triggerTapHaptic } from "../feedback/haptics";
import { useThemePalette } from "../theme/themePalette";

interface AccountSetupScreenProps {
  onComplete: () => void;
  isActive?: boolean;
}

function isValidUsername(username: string): boolean {
  return /^[a-z0-9_]{3,20}$/.test(username);
}

export function AccountSetupScreen({ onComplete }: Readonly<AccountSetupScreenProps>) {
  const palette = useThemePalette();

  const setUsername = useUserStore((state) => state.setUsername);
  const user = useUserStore((state) => state.user);

  const [usernameInput, setUsernameInput] = useState("");
  const [isChecking, setIsChecking] = useState(false);
  const [isAvailable, setIsAvailable] = useState<boolean | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const checkAvailability = useCallback(async (value: string) => {
    if (!isValidUsername(value)) {
      setIsAvailable(null);
      return;
    }

    setIsChecking(true);
    try {
      const available = await isUsernameAvailable(value);
      setIsAvailable(available);
    } catch {
      setIsAvailable(null);
    } finally {
      setIsChecking(false);
    }
  }, []);

  useEffect(() => {
    if (debounceRef.current) {
      clearTimeout(debounceRef.current);
    }

    if (!isValidUsername(usernameInput)) {
      setIsAvailable(null);
      setIsChecking(false);
      return;
    }

    setIsChecking(true);
    debounceRef.current = setTimeout(() => {
      void checkAvailability(usernameInput);
    }, 400);

    return () => {
      if (debounceRef.current) {
        clearTimeout(debounceRef.current);
      }
    };
  }, [usernameInput, checkAvailability]);

  const handleSubmit = async () => {
    if (!user || !isValidUsername(usernameInput) || !isAvailable) return;

    triggerTapHaptic();
    setIsSubmitting(true);
    setError(null);

    try {
      const success = await setUsername(usernameInput.trim());
      if (success) {
        onComplete();
      } else {
        setError("Username is no longer available.");
        setIsAvailable(false);
      }
    } catch {
      setError("Something went wrong. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const trimmed = usernameInput.trim();
  const valid = isValidUsername(trimmed);
  const canSubmit = valid && isAvailable === true && !isSubmitting && !isChecking;

  let statusText = "";
  let statusColor = palette.textSecondary;

  if (trimmed.length > 0 && !valid) {
    if (trimmed.length < 3) {
      statusText = "Must be at least 3 characters";
    } else {
      statusText = "Only letters, numbers, and underscores";
    }
    statusColor = palette.danger;
  } else if (isChecking) {
    statusText = "Checking availability...";
  } else if (valid && isAvailable === false) {
    statusText = "Username is taken";
    statusColor = palette.danger;
  } else if (valid && isAvailable === true) {
    statusText = "Available!";
    statusColor = palette.success;
  }

  return (
    <View style={[styles.safeArea, { backgroundColor: palette.background }]}>
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        style={styles.keyboardView}
      >
        <Pressable style={{ flex: 1 }} onPress={Keyboard.dismiss} accessible={false}>
          <View style={styles.content}>
            <View style={styles.hero}>
              <Text style={[styles.title, { color: palette.accentSecondaryStrong }]}>Welcome</Text>
              <Text style={[styles.subtitle, { color: palette.textSecondary }]}>
                Choose a username to get started
              </Text>
            </View>

            <View style={styles.inputSection}>
              <View
                style={[
                  styles.inputPanel,
                  { borderColor: palette.accentSecondary, backgroundColor: palette.surface },
                ]}
              >
                <Text style={[styles.inputLabel, { color: palette.textSecondary }]}>USERNAME</Text>
                <TextInput
                  style={[
                    styles.input,
                    {
                      borderColor: palette.border,
                      backgroundColor: palette.background,
                      color: palette.textPrimary,
                    },
                  ]}
                  placeholder="enter username"
                  placeholderTextColor={palette.textSecondary}
                  value={usernameInput}
                  onChangeText={(text) => setUsernameInput(text.toLowerCase())}
                  maxLength={20}
                  autoCapitalize="none"
                  autoCorrect={false}
                  autoFocus
                  returnKeyType="done"
                  onSubmitEditing={() => Keyboard.dismiss()}
                />
                <View style={styles.statusRow}>
                  {statusText ? (
                    <Text style={[styles.statusText, { color: statusColor }]}>{statusText}</Text>
                  ) : null}
                  {isChecking ? (
                    <ActivityIndicator size="small" color={palette.textSecondary} />
                  ) : null}
                </View>
              </View>

              {error ? (
                <Text style={[styles.errorText, { color: palette.danger }]}>{error}</Text>
              ) : null}
            </View>

            <View style={styles.footer}>
              <AppButton
                label="Continue"
                onPress={handleSubmit}
                palette={palette}
                kind="primary"
                disabled={!canSubmit || isSubmitting}
                isLoading={isSubmitting}
                style={{ flex: 1 }}
              />
            </View>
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
  inputSection: {
    gap: 12,
  },
  inputPanel: {
    borderWidth: 1,
    borderRadius: 0,
    paddingHorizontal: 14,
    paddingVertical: 12,
    gap: 10,
  },
  inputLabel: {
    fontSize: 12,
    fontWeight: "800",
    letterSpacing: 1.1,
    textTransform: "uppercase",
  },
  input: {
    borderWidth: 1,
    borderRadius: 0,
    height: 48,
    paddingHorizontal: 16,
    fontSize: 16,
    fontWeight: "700",
  },
  statusRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    minHeight: 20,
  },
  statusText: {
    fontSize: 13,
    fontWeight: "700",
  },
  errorText: {
    fontSize: 14,
    fontWeight: "700",
    textAlign: "center",
  },
  footer: {
    gap: 12,
  },
});
