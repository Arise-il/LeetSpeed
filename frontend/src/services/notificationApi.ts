
import { apiClient } from "./apiClient";
import { throwApiError } from "./apiError";

import type {
  AcceptRoomInviteResponse,
  NotificationsResponse,
  SendRoomInviteRequest,
} from "../types/notification";

// 1. Get the authenticated user's notifications
export async function getNotifications(): Promise<NotificationsResponse> {
  const response = await apiClient("/api/notifications");

  if (!response.ok) {
    await throwApiError(response);
  }

  return (await response.json()) as NotificationsResponse;
}

// 2. Mark a notification as read
export async function markNotificationRead(
  notificationId: number,
): Promise<void> {
  const response = await apiClient(
    `/api/notifications/${notificationId}/read`,
    {
      method: "PATCH",
    },
  );

  if (!response.ok) {
    await throwApiError(response);
  }
}

// 3. Invite a friend to a private room
export async function sendRoomInvite(
  roomId: number,
  receiverUserId: number,
): Promise<void> {
  const body: SendRoomInviteRequest = {
    receiverUserId,
  };

  const response = await apiClient(
    `/api/rooms/${roomId}/invite`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(body),
    },
  );

  if (!response.ok) {
    await throwApiError(response);
  }
}

// 4. Accept a room invitation
export async function acceptRoomInvite(
  notificationId: number,
): Promise<AcceptRoomInviteResponse> {
  const response = await apiClient(
    `/api/notifications/${notificationId}/accept`,
    {
      method: "POST",
    },
  );

  if (!response.ok) {
    await throwApiError(response);
  }

  return (await response.json()) as AcceptRoomInviteResponse;
}

// 5. Decline a room invitation
export async function declineRoomInvite(
  notificationId: number,
): Promise<void> {
  const response = await apiClient(
    `/api/notifications/${notificationId}/decline`,
    {
      method: "POST",
    },
  );

  if (!response.ok) {
    await throwApiError(response);
  }
}
