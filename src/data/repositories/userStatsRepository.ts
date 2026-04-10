import { doc, getDoc } from "firebase/firestore";

import { normalizeUserStats } from "../../domain/account/stats";
import type { UserStats } from "../../domain/account/types";
import { firebaseFirestore } from "../firebase/config";
import { firestoreCollections } from "../firebase/contracts";
import { reportError } from "../observability/errorReporter";

export async function loadUserStatsFromCloud(userId: string): Promise<UserStats | null> {
  if (!firebaseFirestore) {
    return null;
  }

  try {
    const userSnap = await getDoc(doc(firebaseFirestore, firestoreCollections.users, userId));
    if (!userSnap.exists()) {
      return null;
    }

    const data = userSnap.data();
    return normalizeUserStats((data.stats as Partial<UserStats> | undefined) ?? null);
  } catch (error) {
    reportError(error, { stage: "load-cloud-user-stats", userId });
    return null;
  }
}
