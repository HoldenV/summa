import {
  InputAccessoryView,
  Keyboard,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";

import { triggerTapHaptic } from "../feedback/haptics";
import type { ThemePalette } from "../theme/themePalette";

interface KeyboardDoneAccessoryProps {
  nativeId: string;
  palette: ThemePalette;
}

export function KeyboardDoneAccessory({ nativeId, palette }: Readonly<KeyboardDoneAccessoryProps>) {
  if (Platform.OS !== "ios") {
    return null;
  }

  return (
    <InputAccessoryView nativeID={nativeId}>
      <View
        style={[
          styles.keyboardAccessory,
          { borderTopColor: palette.border, backgroundColor: palette.surface },
        ]}
      >
        <Pressable
          onPress={() => {
            triggerTapHaptic();
            Keyboard.dismiss();
          }}
          style={styles.doneButton}
        >
          <Text style={[styles.doneButtonText, { color: palette.accentStrong }]}>Done</Text>
        </Pressable>
      </View>
    </InputAccessoryView>
  );
}

const styles = StyleSheet.create({
  keyboardAccessory: {
    borderTopWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 10,
    alignItems: "flex-end",
  },
  doneButton: {
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  doneButtonText: {
    fontSize: 16,
    fontWeight: "800",
  },
});
