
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

  const response = await apiClient(`http://localhost:3000/api/friends?${params}`);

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

  const response = await apiClient(`http://localhost:3000/api/friends/requests?${params}`);

  return handleResponse<FriendRequestsResponse>(response);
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

  const response = await apiClient(`http://localhost:3000/api/users/search?${params}`);

  return handleResponse<PlayerSearchResponse>(response);
}

// Send a friend request
export async function sendFriendRequest(
  receiverUserId: number
): Promise<SendFriendRequestResponse> {
  const response = await apiClient("http://localhost:3000/api/friends/requests", {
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
    `http://localhost:3000/api/friends/requests/${requestId}/accept`,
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
    `http://localhost:3000/api/friends/requests/${requestId}/decline`,
    {
      method: "POST",
    }
  );

  return handleResponse<DeclineFriendRequestResponse>(response);
}

// Remove an existing friend
export async function removeFriend(
  userId: number
): Promise<void> {
  const response = await apiClient(`http://localhost:3000/api/friends/${userId}`, {
    method: "DELETE",
  });

  if (!response.ok) {
    await throwApiError(response);
  }
}
