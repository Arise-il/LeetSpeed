
export type NotificationType =
  | "FRIEND_REQUEST"
  | "ROOM_INVITE";

export type NotificationStatus =
  | "PENDING"
  | "ACCEPTED"
  | "DECLINED";

export interface Notification {
  id: number;

  type: NotificationType;

  senderId: number;
  senderUsername: string;
  receiverId: number;

  // Friendship ID for friend requests; null for room invitations.
  referenceId: number | null;

  // Room ID for room invitations; null for friend requests.
  roomId: number | null;

  isRead: boolean;
  status: NotificationStatus;

  createdAt: string;
}

export interface NotificationsResponse {
  items: Notification[];
  unreadCount: number;
}

export interface SendRoomInviteRequest {
  receiverUserId: number;
}

export interface AcceptRoomInviteResponse {
  notificationId: number;
  roomId: number;
  status: "ACCEPTED";
}
