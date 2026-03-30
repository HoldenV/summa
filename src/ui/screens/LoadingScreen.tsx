import { useEffect, useState } from "react";
import { ActivityIndicator, StyleSheet, View } from "react-native";

import { useThemePalette } from "../theme/themePalette";

const INDICATOR_DELAY_MS = 500;

export function LoadingScreen() {
  const palette = useThemePalette();
  const [showIndicator, setShowIndicator] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => {
      setShowIndicator(true);
    }, INDICATOR_DELAY_MS);

    return () => clearTimeout(timer);
  }, []);

  return (
    <View style={[styles.container, { backgroundColor: palette.background }]}>
      {showIndicator && <ActivityIndicator size="large" color={palette.textSecondary} />}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
});
