import { Image, StyleSheet, View } from "react-native";

import splashImage from "../../../assets/splash.png";
import { useThemePalette } from "../theme/themePalette";

export function SplashScreen() {
  const palette = useThemePalette();

  return (
    <View style={[styles.container, { backgroundColor: palette.background }]}>
      <Image source={splashImage} style={styles.image} resizeMode="contain" />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    overflow: "visible",
  },
  image: {
    width: "100%",
    height: "100%",
  },
});
