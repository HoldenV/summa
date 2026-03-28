import { ActivityIndicator, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { useThemePalette } from "../theme/themePalette";

export function SplashScreen() {
  const palette = useThemePalette();

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: palette.background }]}>
      <View style={[styles.container, { backgroundColor: palette.backgroundAlt }]}>
        <Text style={[styles.brand, { color: palette.textPrimary }]}>SUMMA</Text>
        <Text style={[styles.subtitle, { color: palette.textSecondary }]}>Daily logic ritual</Text>
        <ActivityIndicator color={palette.accent} size="large" style={styles.loader} />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  container: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: 24,
  },
  brand: {
    fontSize: 46,
    fontWeight: "900",
    letterSpacing: 3,
  },
  subtitle: {
    marginTop: 10,
    fontSize: 16,
    fontWeight: "600",
    letterSpacing: 0.4,
  },
  loader: {
    marginTop: 28,
  },
});
