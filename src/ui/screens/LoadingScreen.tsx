import { useEffect, useState } from "react";
import { ActivityIndicator, StyleSheet, View } from "react-native";

import { useThemePalette } from "../theme/themePalette";

const INDICATOR_DELAY_MS = 500;

interface LoadingScreenProps {
  isActive?: boolean;
}

export function LoadingScreen({ isActive = true }: Readonly<LoadingScreenProps>) {
  const palette = useThemePalette();
  const [showIndicator, setShowIndicator] = useState(false);

  useEffect(() => {
    if (!isActive) {
      return;
    }

    const timer = setTimeout(() => {
      setShowIndicator(true);
    }, INDICATOR_DELAY_MS);

    return () => clearTimeout(timer);
  }, [isActive]);

  return (
    <View style={[styles.container, { backgroundColor: palette.background }]}>
      {showIndicator && <ActivityIndicator size="large" color={palette.accent} />}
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
