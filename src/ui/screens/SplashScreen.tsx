import { Image, StyleSheet, View } from "react-native";

import splashImage from "../../../assets/splash.png";
import { useThemePalette } from "../theme/themePalette";

export function SplashScreen() {
  const palette = useThemePalette();

  return (
    <View style={[styles.safeArea, { backgroundColor: palette.background }]}>
      <View style={styles.container}>
        <Image source={splashImage} style={styles.image} />
      </View>
    </View>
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
  },
  image: {
    width: "100%",
    height: "100%",
    resizeMode: "contain",
  },
});
