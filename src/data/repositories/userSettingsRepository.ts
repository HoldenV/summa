import { doc, getDoc, setDoc } from "firebase/firestore";

import { firebaseAuth, firebaseFirestore } from "../firebase/config";
import { firestoreCollections } from "../firebase/contracts";
import { reportError } from "../observability/errorReporter";

export interface CloudUserSettings {
  accent: "slate" | "bone" | "ember" | "verdant" | "obsidian" | "dune" | "forest" | "violet";
  isDark?: boolean;
  hapticsEnabled: boolean;
  animationsDisabled?: boolean;
  isDeveloper?: boolean;
  lastSettingsSyncedAt: number;
}

function isCloudSettings(value: unknown): value is Omit<CloudUserSettings, "lastSettingsSyncedAt"> {
  if (!value || typeof value !== "object") {
    return false;
  }

  const settings = value as Record<string, unknown>;
  if (typeof settings.accent !== "string" || typeof settings.hapticsEnabled !== "boolean") {
    return false;
  }

  if (settings.animationsDisabled != null && typeof settings.animationsDisabled !== "boolean") {
    return false;
  }

  if (settings.isDeveloper != null && typeof settings.isDeveloper !== "boolean") {
    return false;
  }

  return true;
}

export async function pushUserSettingsToCloud(
  settings: Omit<CloudUserSettings, "lastSettingsSyncedAt">,
): Promise<number | null> {
  const activeUserId = firebaseAuth?.currentUser?.uid;
  if (!firebaseFirestore || !activeUserId) {
    return null;
  }

  const syncedAt = Date.now();

  await setDoc(
    doc(firebaseFirestore, firestoreCollections.users, activeUserId),
    {
      settings,
      lastSettingsSyncedAt: syncedAt,
      updatedAt: syncedAt,
    },
    { merge: true },
  );

  return syncedAt;
}

export async function loadUserSettingsFromCloud(userId: string): Promise<CloudUserSettings | null> {
  if (!firebaseFirestore) {
    return null;
  }

  try {
    const userSnap = await getDoc(doc(firebaseFirestore, firestoreCollections.users, userId));
    if (!userSnap.exists()) {
      return null;
    }

    const data = userSnap.data();
    if (!isCloudSettings(data.settings)) {
      return null;
    }

    return {
      ...data.settings,
      lastSettingsSyncedAt:
        typeof data.lastSettingsSyncedAt === "number" ? data.lastSettingsSyncedAt : Date.now(),
    };
  } catch (error) {
    reportError(error, { stage: "load-cloud-user-settings", userId });
    return null;
  }
}
