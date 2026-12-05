
// import { http, HttpResponse } from "msw";
// import type { Room } from "../types/room";
// import type { Notification } from "../types/notification";
// import {
//   getMockUserFromRequest,
//   mockAccounts,
// } from "./mockUsers";

// type Invitation = {
//   id: number;
//   roomId: number | null;
//   senderId: number;
//   receiverId: number;
//   status: "PENDING" | "ACCEPTED" | "DECLINED";
//   isRead: boolean;
//   createdAt: string;
// };

// type FriendRequest = {
//   requestId: number;
//   senderUserId: number;
//   receiverUserId: number;
//   status: "pending" | "accepted" | "declined";
//   createdAt: string;
// };

// type FriendsData = {
//   players: {
//     userId: number;
//     username: string;
//   }[];
//   friendships: [number, number][];
//   requests: FriendRequest[];
// };

// const INVITES_KEY = "leetspeed_mock_invitations";
// const FRIENDS_KEY = "leetspeed_mock_friends";
// const ROOMS_KEY = "leetspeed_mock_rooms";
// const READ_KEY = "leetspeed_mock_notification_reads";

// function readStorage<T>(key: string, fallback: T): T {
//   const value = localStorage.getItem(key);

//   if (!value) return fallback;

//   try {
//     return JSON.parse(value) as T;
//   } catch {
//     return fallback;
//   }
// }

// function saveStorage<T>(key: string, value: T) {
//   localStorage.setItem(key, JSON.stringify(value));
// }

// function getInvitations() {
//   return readStorage<Invitation[]>(INVITES_KEY, []);
// }

// function getRooms() {
//   return readStorage<Room[]>(ROOMS_KEY, []);
// }

// function getFriendsData() {
//   return readStorage<FriendsData | null>(FRIENDS_KEY, null);
// }

// function getReadIds() {
//   return readStorage<number[]>(READ_KEY, []);
// }

// function getUsername(userId: number) {
//   const account = mockAccounts.find((user) => user.id === userId);

//   if (account) return account.username;

//   const friends = getFriendsData();

//   return (
//     friends?.players.find((user) => user.userId === userId)
//       ?.username ?? "Unknown player"
//   );
// }

// function unauthorized() {
//   return HttpResponse.json(
//     { message: "You must sign in first." },
//     { status: 401 },
//   );
// }

// function error(message: string, status: number) {
//   return HttpResponse.json({ message }, { status });
// }

// function areFriends(a: number, b: number) {
//   const data = getFriendsData();

//   return data?.friendships.some(
//     ([first, second]) =>
//       (first === a && second === b) ||
//       (first === b && second === a),
//   ) ?? false;
// }

// // Generate notifications from existing friend requests.
// // These are NOT duplicate friend request records.
// function getFriendNotifications(userId: number): Notification[] {
//   const data = getFriendsData();
//   const readIds = getReadIds();

//   if (!data) return [];

//   return data.requests
//     .filter(
//       (request) =>
//         request.receiverUserId === userId &&
//         request.status === "pending",
//     )
//     .map((request) => {
//       // Reserve a separate ID range for friend notifications.
//       const id = 1_000_000 + request.requestId;

//       return {
//         id,
//         type: "FRIEND_REQUEST",
//         senderId: request.senderUserId,
//         senderUsername: getUsername(request.senderUserId),
//         receiverId: request.receiverUserId,
//         referenceId: request.requestId,
//         isRead: readIds.includes(id),
//         status: "PENDING",
//         createdAt: request.createdAt,
//       };
//     });
// }

// function getRoomNotifications(userId: number): Notification[] {
//   const rooms = getRooms();

//   return getInvitations()
//     .filter((invite) => invite.receiverId === userId)
//     .filter(
//       (invite) =>
//         invite.status !== "PENDING" ||
//         rooms.some(
//           (room) =>
//             room.roomId === invite.roomId &&
//             room.status === "waiting",
//         ),
//     )
//     .map((invite) => ({
//       id: invite.id,
//       type: "ROOM_INVITE" as const,
//       senderId: invite.senderId,
//       senderUsername: getUsername(invite.senderId),
//       receiverId: invite.receiverId,
//       referenceId: invite.roomId,
//       isRead: invite.isRead,
//       status: invite.status,
//       createdAt: invite.createdAt,
//     }));
// }

// function getNotificationsForUser(userId: number) {
//   return [
//     ...getFriendNotifications(userId),
//     ...getRoomNotifications(userId),
//   ].sort(
//     (a, b) =>
//       new Date(b.createdAt).getTime() -
//       new Date(a.createdAt).getTime(),
//   );
// }

// export const notificationHandlers = [
//   // GET /notifications
//   http.get("*/notifications", ({ request }) => {
//     const user = getMockUserFromRequest(request);
//     if (!user) return unauthorized();

//     const items = getNotificationsForUser(user.id);

//     return HttpResponse.json({
//       items,
//       unreadCount: items.filter((item) => !item.isRead).length,
//     });
//   }),

//   // PATCH /notifications/:id/read
//   http.patch(
//     "*/notifications/:id/read",
//     ({ request, params }) => {
//       const user = getMockUserFromRequest(request);
//       if (!user) return unauthorized();

//       const id = Number(params.id);

//       const notification = getNotificationsForUser(user.id).find(
//         (item) => item.id === id,
//       );

//       if (!notification) {
//         return error("Notification not found.", 404);
//       }

//       if (notification.type === "FRIEND_REQUEST") {
//         const readIds = getReadIds();

//         if (!readIds.includes(id)) {
//           saveStorage(READ_KEY, [...readIds, id]);
//         }
//       } else {
//         const invitations = getInvitations();
//         const invitation = invitations.find(
//           (item) =>
//             item.id === id &&
//             item.receiverId === user.id,
//         );

//         if (!invitation) {
//           return error("Invitation not found.", 404);
//         }

//         invitation.isRead = true;
//         saveStorage(INVITES_KEY, invitations);
//       }

//       return new HttpResponse(null, { status: 204 });
//     },
//   ),

//   // POST /rooms/:roomId/invite
//   http.post(
//     "/api/rooms/:roomId/invite",
//     async ({ request, params }) => {
//       const user = getMockUserFromRequest(request);
//       if (!user) return unauthorized();

//       const roomId = Number(params.roomId);
//       const room = getRooms().find(
//         (item) => item.roomId === roomId,
//       );

//       if (!room) {
//         return error("Room not found.", 404);
//       }

//       if (room.ownerId !== user.id) {
//         return error("Only the host can invite friends.", 403);
//       }

//       if (room.status !== "waiting") {
//         return error("Room is not accepting players.", 409);
//       }

//       let body: { receiverUserId?: number };

//       try {
//         body = (await request.json()) as typeof body;
//       } catch {
//         return error("Invalid request body.", 400);
//       }

//       const receiverId = body?.receiverUserId;

//       if (
//         typeof receiverId !== "number" ||
//         !Number.isSafeInteger(receiverId) ||
//         receiverId === user.id
//       ) {
//         return error("Invalid receiver.", 400);
//       }

//       // Invitations can only target registered friends.
//       const receiver = mockAccounts.find(
//         (account) => account.id === receiverId,
//       );

//       if (!receiver) {
//         return error("User not found.", 404);
//       }

//       if (!areFriends(user.id, receiverId)) {
//         return error("You can only invite friends.", 403);
//       }

//       if (
//         room.players.some((player) => player.id === receiverId)
//       ) {
//         return error("Player is already in this room.", 409);
//       }

//       if (room.players.length >= room.config.maxPlayers) {
//         return error("Room is full.", 409);
//       }

//       const invitations = getInvitations();

//       const alreadyInvited = invitations.some(
//         (invite) =>
//           invite.roomId === roomId &&
//           invite.receiverId === receiverId &&
//           invite.status === "PENDING",
//       );

//       if (alreadyInvited) {
//         return error("Invitation already sent.", 409);
//       }

//       const invitation: Invitation = {
//         id: Math.max(0, ...invitations.map((i) => i.id)) + 1,
//         roomId,
//         senderId: user.id,
//         receiverId,
//         status: "PENDING",
//         isRead: false,
//         createdAt: new Date().toISOString(),
//       };

//       invitations.push(invitation);
//       saveStorage(INVITES_KEY, invitations);

//       return HttpResponse.json(invitation, { status: 201 });
//     },
//   ),

//   // POST /notifications/:id/accept
//   http.post(
//     "*/notifications/:id/accept",
//     ({ request, params }) => {
//       const user = getMockUserFromRequest(request);
//       if (!user) return unauthorized();

//       const id = Number(params.id);
//       const invitations = getInvitations();

//       const invitation = invitations.find(
//         (item) =>
//           item.id === id &&
//           item.receiverId === user.id &&
//           item.status === "PENDING",
//       );

//       if (!invitation) {
//         return error("Pending invitation not found.", 404);
//       }

//       const rooms = getRooms();
//       const room = rooms.find(
//         (item) => item.roomId === invitation.roomId,
//       );

//       if (!room || room.status !== "waiting") {
//         return error("Room is no longer available.", 409);
//       }

//       const alreadyJoined = room.players.some(
//         (player) => player.id === user.id,
//       );

//       if (
//         !alreadyJoined &&
//         room.players.length >= room.config.maxPlayers
//       ) {
//         return error("Room is full.", 409);
//       }

//       if (!alreadyJoined) {
//         room.players.push({
//           id: user.id,
//           name: user.username,
//           eloRating: user.eloRating,
//           avatarUrl: user.avatarUrl,
//           isReady: false,
//         });
//       }

//       invitation.status = "ACCEPTED";
//       invitation.isRead = true;

//       saveStorage(ROOMS_KEY, rooms);
//       saveStorage(INVITES_KEY, invitations);

//       return HttpResponse.json({
//         roomId: room.roomId,
//         status: "ACCEPTED",
//       });
//     },
//   ),

//   // POST /notifications/:id/decline
//   http.post(
//     "*/notifications/:id/decline",
//     ({ request, params }) => {
//       const user = getMockUserFromRequest(request);
//       if (!user) return unauthorized();

//       const invitations = getInvitations();

//       const invitation = invitations.find(
//         (item) =>
//           item.id === Number(params.id) &&
//           item.receiverId === user.id &&
//           item.status === "PENDING",
//       );

//       if (!invitation) {
//         return error("Pending invitation not found.", 404);
//       }

//       invitation.status = "DECLINED";
//       invitation.isRead = true;

//       saveStorage(INVITES_KEY, invitations);

//       return new HttpResponse(null, { status: 204 });
//     },
//   ),
// ];
