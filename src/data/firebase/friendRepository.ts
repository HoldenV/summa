import { collection, doc, getDoc, getDocs, query, setDoc, where } from "firebase/firestore";
import { firebaseFirestore } from "./config";
import { firestoreCollections, friendshipDocId } from "./contracts";
import type { UserProfile } from "./authRepository";
import type { FriendRelationship } from "../../domain/friends/types";

export async function syncProfileToFirestore(profile: UserProfile): Promise<void> {
  if (!firebaseFirestore) return;

  const userRef = doc(firebaseFirestore, firestoreCollections.users, profile.id);
  await setDoc(
    userRef,
    {
      id: profile.id,
      displayName: profile.displayName,
      friendCode: profile.friendCode,
      isAnonymous: profile.isAnonymous,
      provider: profile.provider,
      updatedAt: Date.now(),
    },
    { merge: true },
  );
}

export async function findUserIdByFriendCode(code: string): Promise<string | null> {
  if (!firebaseFirestore) return null;

  const usersRef = collection(firebaseFirestore, firestoreCollections.users);
  const q = query(usersRef, where("friendCode", "==", code.toUpperCase()));
  const snapshot = await getDocs(q);

  if (snapshot.empty) return null;
  return snapshot.docs[0].id;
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
      status: "accepted", // Starting with simple 1-way for now
    },
    { merge: true },
  );
}

export async function loadFriendships(userId: string): Promise<FriendRelationship[]> {
  if (!firebaseFirestore) return [];

  const friendsRef = collection(firebaseFirestore, firestoreCollections.friendships);
  const q = query(friendsRef, where("participants", "array-contains", userId));
  const snapshot = await getDocs(q);

  const relationships: FriendRelationship[] = [];

  for (const friendshipDoc of snapshot.docs) {
    const data = friendshipDoc.data();
    const otherUserId = data.participants.find((p: string) => p !== userId);

    if (otherUserId) {
      // Fetch the other user's profile to get their display name
      const userRef = doc(firebaseFirestore, firestoreCollections.users, otherUserId);
      const userSnap = await getDoc(userRef);

      if (userSnap.exists()) {
        const userData = userSnap.data();
        relationships.push({
          id: otherUserId,
          displayName: userData.displayName || "Unknown Solver",
          status: data.status || "accepted",
        });
      }
    }
  }

  return relationships;
}
