import { Image, StyleSheet, View } from "react-native";

import splashImage from "../../../assets/splash.png";

export function SplashScreen() {
  return (
    <View style={styles.container}>
      <Image source={splashImage} style={styles.image} resizeMode="contain" />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#000000",
    overflow: "visible",
  },
  image: {
    width: "100%",
    height: "100%",
  },
});
