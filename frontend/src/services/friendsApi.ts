
import { apiClient } from "./apiClient";
import { throwApiError } from "./apiError";

import type {
  FriendsResponse,
  FriendRequestsResponse,
  PlayerSearchResponse,
  SendFriendRequestResponse,
  AcceptFriendRequestResponse,
  DeclineFriendRequestResponse,
} from "../types/friends";

async function handleResponse<T>(response: Response): Promise<T> {
  if (!response.ok) {
    await throwApiError(response);
  }

  return response.json() as Promise<T>;
}

// Get the current user's friends
export async function getFriends(
  page = 1,
  limit = 5
): Promise<FriendsResponse> {
  const params = new URLSearchParams({
    page: String(page),
    limit: String(limit),
  });

  const response = await apiClient(`/api/friends?${params}`);

  return handleResponse<FriendsResponse>(response);
}

// Get incoming friend requests
export async function getFriendRequests(
  page = 1,
  limit = 2
): Promise<FriendRequestsResponse> {
  const params = new URLSearchParams({
    page: String(page),
    limit: String(limit),
  });

  const response = await apiClient(`/api/friends/requests?${params}`);

  return handleResponse<FriendRequestsResponse>(response);
}

// Outgoing requests include their ID and the receiver's user ID.
export type OutgoingFriendRequest = {
  requestId: number;
  receiver: { userId: number; username: string; rating?: number };
  createdAt: string;
};

type OutgoingFriendRequestsResponse = {
  items: OutgoingFriendRequest[];
  page: number;
  limit: number;
  total: number;
};

// This is separate from getFriendRequests(), which loads incoming requests.
export async function getOutgoingFriendRequests(
  page = 1,
  limit = 20
): Promise<OutgoingFriendRequestsResponse> {
  const params = new URLSearchParams({
    direction: "outgoing",
    page: String(page),
    limit: String(limit),
  });

  const response = await apiClient(`/api/friends/requests?${params}`);
  return handleResponse<OutgoingFriendRequestsResponse>(response);
}

// Load all pages, since the searched player may not be on the first page.
export async function getOutgoingRequestIds(): Promise<Record<number, number>> {
  const ids: Record<number, number> = {};
  let page = 1;
  let loaded = 0;

  while (true) {
    const result = await getOutgoingFriendRequests(page, 20);

    for (const request of result.items) {
      ids[request.receiver.userId] = request.requestId;
    }

    loaded += result.items.length;
    if (result.items.length === 0 || loaded >= result.total) break;
    page += 1;
  }

  return ids;
}

// Search players by username
export async function searchPlayers(
  username: string,
  page = 1,
  limit = 5
): Promise<PlayerSearchResponse> {
  const params = new URLSearchParams({
    username,
    page: String(page),
    limit: String(limit),
  });

  const response = await apiClient(`/api/users/search?${params}`);

  return handleResponse<PlayerSearchResponse>(response);
}

// Send a friend request
export async function sendFriendRequest(
  receiverUserId: number
): Promise<SendFriendRequestResponse> {
  const response = await apiClient("/api/friends/requests", {
    method: "POST",
    body: JSON.stringify({
        receiverUserId: Number(receiverUserId),
      }),
  });

  return handleResponse<SendFriendRequestResponse>(response);
}

// Accept an incoming friend request
export async function acceptFriendRequest(
  requestId: number
): Promise<AcceptFriendRequestResponse> {
  const response = await apiClient(
    `/api/friends/requests/${requestId}/accept`,
    {
      method: "POST",
    }
  );

  return handleResponse<AcceptFriendRequestResponse>(response);
}

// Decline an incoming friend request
export async function declineFriendRequest(
  requestId: number
): Promise<DeclineFriendRequestResponse> {
  const response = await apiClient(
    `/api/friends/requests/${requestId}/decline`,
    {
      method: "POST",
    }
  );

  return handleResponse<DeclineFriendRequestResponse>(response);
}

// Cancel an outgoing pending friend request (sender only).
export async function cancelOutgoingFriendRequest(
  requestId: number
): Promise<{ requestId: number; status: "CANCELLED" }> {
  const response = await apiClient(
    `/api/friends/requests/${requestId}/cancel`,
    { method: "POST" }
  );

  return handleResponse<{ requestId: number; status: "CANCELLED" }>(response);
}

// Remove an existing friend
export async function removeFriend(
  userId: number
): Promise<void> {
  const response = await apiClient(`/api/friends/${userId}`, {
    method: "DELETE",
  });

  if (!response.ok) {
    await throwApiError(response);
  }
}
