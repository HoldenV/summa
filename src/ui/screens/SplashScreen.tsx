import { ActivityIndicator, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { useThemePalette } from "../theme/themePalette";

export function SplashScreen() {
  const palette = useThemePalette();

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: palette.background }]}>
      <View style={styles.container}>
        <View style={styles.gridMark}>
          {Array.from({ length: 9 }, (_, index) => (
            <View
              key={index}
              style={[
                styles.gridCell,
                {
                  borderColor: palette.border,
                  backgroundColor:
                    index === 1 || index === 4 || index === 7
                      ? palette.accentSoft
                      : palette.surface,
                },
              ]}
            />
          ))}
        </View>

        <View
          style={[
            styles.brandPanel,
            { borderColor: palette.border, backgroundColor: palette.surface },
          ]}
        >
          <Text style={[styles.brand, { color: palette.textPrimary }]}>SUMMA</Text>
          <Text style={[styles.subtitle, { color: palette.textSecondary }]}>
            A math sudoku game
          </Text>
          <ActivityIndicator color={palette.accentStrong} size="small" style={styles.loader} />
        </View>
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
    paddingHorizontal: 24,
    gap: 18,
  },
  gridMark: {
    width: 120,
    flexDirection: "row",
    flexWrap: "wrap",
  },
  gridCell: {
    width: 40,
    height: 40,
    borderWidth: 1,
  },
  brandPanel: {
    width: "100%",
    maxWidth: 320,
    borderWidth: 1,
    paddingHorizontal: 18,
    paddingVertical: 20,
    alignItems: "center",
    gap: 8,
  },
  brand: {
    fontSize: 42,
    fontWeight: "900",
    letterSpacing: 2.8,
  },
  subtitle: {
    fontSize: 15,
    fontWeight: "700",
    letterSpacing: 0.8,
    textTransform: "uppercase",
  },
  loader: {
    marginTop: 4,
  },
});
