import { create } from "zustand";

export interface FriendRelationship {
  id: string;
  displayName: string;
  status: "pending" | "accepted";
}

interface FriendStoreState {
  relationships: FriendRelationship[];
  seedDemoRelationships: () => void;
  acceptFriend: (id: string) => void;
}

const seedData: FriendRelationship[] = [
  { id: "f1", displayName: "River", status: "accepted" },
  { id: "f2", displayName: "Kai", status: "accepted" },
  { id: "f4", displayName: "Noa", status: "pending" },
];

export const useFriendStore = create<FriendStoreState>((set) => ({
  relationships: [],
  seedDemoRelationships: () => set({ relationships: seedData }),
  acceptFriend: (id: string) => {
    set((state) => ({
      relationships: state.relationships.map((friend) =>
        friend.id === id ? { ...friend, status: "accepted" } : friend,
      ),
    }));
  },
}));
