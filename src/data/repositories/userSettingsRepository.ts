import { firebaseAuth } from "../firebase/config";

interface CloudUserSettings {
  mode: "light" | "dark";
  accent: "ocean" | "sunset" | "forest" | "violet";
  hapticsEnabled: boolean;
}

export async function pushUserSettingsToCloud(settings: CloudUserSettings): Promise<void> {
  // Placeholder transport until Firestore profile writes are wired.
  await new Promise((resolve) => setTimeout(resolve, 120));

  const activeUserId = firebaseAuth?.currentUser?.uid;
  if (activeUserId && settings.mode.length > 0) {
    // Future implementation: write settings to a per-user cloud document.
  }
}
