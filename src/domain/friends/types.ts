export interface FriendRelationship {
  id: string;
  displayName: string;
  username: string;
  status: "pending" | "accepted";
  initiatorId: string;
}
