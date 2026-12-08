
export interface PaginatedResponse<T> {
  items: T[];
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface Friend {
  userId: number;
  username: string;
  avatarUrl?: string | null;  eloRating: number;
  isOnline?: boolean | null;
}

export interface FriendRequest {
  requestId: number;
  sender: {
    userId: number;
    username: string;
    avatarUrl?: string | null;    eloRating: number;
  };
  createdAt: string;
}

export type FriendshipStatus =
  | "none"
  | "friends"
  | "outgoing_pending"
  | "incoming_pending";

export interface PlayerSearchResult {
  userId: number;
  username: string;
  avatarUrl?: string | null;  eloRating: number;
  relationship: FriendshipStatus;
}

export interface SendFriendRequestBody {
  receiverUserId: number;
}

export interface SendFriendRequestResponse {
  requestId: number;
  senderUserId: number;
  receiverUserId: number;
  status: "pending";
  createdAt: string;
}

export interface AcceptFriendRequestResponse {
  requestId: number;
  status: "accepted";
  friendUserId: number;
}

export interface DeclineFriendRequestResponse {
  requestId: number;
  status: "declined";
}

export type FriendsResponse = PaginatedResponse<Friend>;
export type FriendRequestsResponse = PaginatedResponse<FriendRequest>;
export type PlayerSearchResponse = PaginatedResponse<PlayerSearchResult>;
