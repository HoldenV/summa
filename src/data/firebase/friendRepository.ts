import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  query,
  setDoc,
  updateDoc,
  where,
} from "firebase/firestore";
import { firebaseFirestore } from "./config";
import { firestoreCollections, friendshipDocId } from "./contracts";
import type { FriendRelationship } from "../../domain/friends/types";

export async function findUserIdByUsername(username: string): Promise<string | null> {
  if (!firebaseFirestore) return null;

  const normalizedUsername = username.trim().toLowerCase();
  if (!normalizedUsername) {
    return null;
  }

  const usernameRef = doc(firebaseFirestore, "usernameIndex", normalizedUsername);
  const usernameSnap = await getDoc(usernameRef);

  if (!usernameSnap.exists()) return null;
  return usernameSnap.data().userId ?? null;
}

export async function createFriendship(currentUserId: string, targetUserId: string): Promise<void> {
  if (!firebaseFirestore) return;

  const docId = friendshipDocId(currentUserId, targetUserId);
  const friendRef = doc(firebaseFirestore, firestoreCollections.friendships, docId);

  await setDoc(
    friendRef,
    {
      participants: [currentUserId, targetUserId],
      createdAt: Date.now(),
      status: "pending",
      initiatorId: currentUserId,
    },
    { merge: true },
  );
}

export async function updateFriendshipStatus(
  currentUserId: string,
  targetUserId: string,
  status: "accepted",
): Promise<void> {
  if (!firebaseFirestore) return;

  const docId = friendshipDocId(currentUserId, targetUserId);
  const friendRef = doc(firebaseFirestore, firestoreCollections.friendships, docId);

  await updateDoc(friendRef, { status });
}

export async function deleteFriendship(currentUserId: string, targetUserId: string): Promise<void> {
  if (!firebaseFirestore) return;

  const docId = friendshipDocId(currentUserId, targetUserId);
  const friendRef = doc(firebaseFirestore, firestoreCollections.friendships, docId);

  await deleteDoc(friendRef);
}

export async function loadFriendships(userId: string): Promise<FriendRelationship[]> {
  if (!firebaseFirestore) return [];

  const firestore = firebaseFirestore;
  const friendsRef = collection(firestore, firestoreCollections.friendships);
  const q = query(friendsRef, where("participants", "array-contains", userId));
  const snapshot = await getDocs(q);

  const relationships = await Promise.all(
    snapshot.docs.map(async (friendshipDoc) => {
      const data = friendshipDoc.data();
      const otherUserId = data.participants.find((participant: string) => participant !== userId);

      if (!otherUserId) {
        return null;
      }

      const userRef = doc(firestore, firestoreCollections.users, otherUserId);
      const userSnap = await getDoc(userRef);

      if (!userSnap.exists()) {
        return null;
      }

      const userData = userSnap.data();
      return {
        id: otherUserId,
        displayName: userData.displayName || "Unknown Solver",
        username: userData.username || "",
        status: data.status || "accepted",
        initiatorId: data.initiatorId || "",
      } satisfies FriendRelationship;
    }),
  );

  return relationships.filter(
    (relationship): relationship is FriendRelationship => relationship != null,
  );
}
