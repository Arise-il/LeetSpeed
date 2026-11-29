
import { http, HttpResponse } from "msw";
import type { Room, RoomConfig } from "../types/room";
import { getMockUserFromRequest } from "./mockUsers";

const STORAGE_KEY = "leetspeed_mock_rooms";

function getRooms(): Room[] {
  const saved = localStorage.getItem(STORAGE_KEY);
  return saved ? (JSON.parse(saved) as Room[]) : [];
}

function saveRooms(rooms: Room[]) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(rooms));
}

function unauthorized() {
  return HttpResponse.json(
    {
      error: {
        code: "UNAUTHENTICATED",
        message: "Access token missing or invalid.",
      },
    },
    { status: 401 },
  );
}

function generateRoomCode(rooms: Room[]): string {
  const characters = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

  let code: string;

  do {
    code = "";

    for (let i = 0; i < 6; i++) {
      const index = Math.floor(Math.random() * characters.length);
      code += characters[index];
    }
  } while (rooms.some((room) => room.roomCode === code));

  return code;
}

export const roomHandlers = [
  // POST /api/rooms - Create a room
  http.post("/api/rooms", async ({ request }) => {
    const account = getMockUserFromRequest(request);

    if (!account) {
      return unauthorized();
    }

    const config = (await request.json()) as RoomConfig;

    if (
      ![2, 3, 4].includes(config.maxPlayers) ||
      !Number.isSafeInteger(config.maxTime) ||
      config.maxTime <= 0 ||
      !["random", "custom"].includes(config.paragraphMode) ||
      (config.paragraphMode === "random" &&
        !["easy", "medium", "hard"].includes(
          config.difficulty ?? "",
        )) ||
      (config.paragraphMode === "custom" &&
        !config.paragraph?.trim())
    ) {
      return HttpResponse.json(
        {
          error: {
            code: "INVALID_CONFIG",
            message: "Invalid room configuration.",
          },
        },
        { status: 400 },
      );
    }

    const rooms = getRooms();

    const roomId =
      Math.max(41, ...rooms.map((room) => room.roomId)) + 1;

    const newRoom: Room = {
      roomId,
      roomCode: generateRoomCode(rooms),
      ownerId: account.id,
      status: "waiting",
      config: {
        paragraphMode: config.paragraphMode,
        difficulty:
          config.paragraphMode === "custom"
            ? null
            : config.difficulty,
        paragraph:
          config.paragraphMode === "custom"
            ? config.paragraph.trim()
            : "",
        maxTime: config.maxTime,
        maxPlayers: config.maxPlayers,
      },
      players: [
        {
          id: account.id,
          name: account.username,
          eloRating: account.eloRating,
          avatarUrl: account.avatarUrl,
          isReady: false,
        },
      ],
      currentMatchId: null,
    };

    saveRooms([...rooms, newRoom]);

    return HttpResponse.json(newRoom, { status: 201 });
  }),

  // GET /api/rooms/:roomId - Get room details
  http.get("/api/rooms/:roomId", ({ request, params }) => {
    const account = getMockUserFromRequest(request);

    if (!account) {
      return unauthorized();
    }

    const roomId = Number(params.roomId);

    const room = getRooms().find(
      (room) => room.roomId === roomId,
    );

    if (!room) {
      return HttpResponse.json(
        {
          error: {
            code: "ROOM_NOT_FOUND",
            message: "Room not found.",
          },
        },
        { status: 404 },
      );
    }

    return HttpResponse.json(room, { status: 200 });
  }),

  // POST /api/rooms/join - Join an existing room
  http.post("/api/rooms/join", async ({ request }) => {
    const account = getMockUserFromRequest(request);

    if (!account) {
      return unauthorized();
    }

    const body = (await request.json()) as {
      roomCode: string;
    };

    const roomCode = body.roomCode?.trim().toUpperCase();

    if (!roomCode) {
      return HttpResponse.json(
        {
          error: {
            code: "INVALID_ROOM_CODE",
            message: "Room code is required.",
          },
        },
        { status: 400 },
      );
    }

    const rooms = getRooms();

    const room = rooms.find(
      (room) => room.roomCode === roomCode,
    );

    if (!room) {
      return HttpResponse.json(
        {
          error: {
            code: "ROOM_NOT_FOUND",
            message: "Room not found.",
          },
        },
        { status: 404 },
      );
    }

    if (room.status !== "waiting") {
      return HttpResponse.json(
        {
          error: {
            code: "ROOM_NOT_WAITING",
            message: "This room is not accepting players.",
          },
        },
        { status: 409 },
      );
    }

    const alreadyJoined = room.players.some(
      (player) => player.id === account.id,
    );

    if (alreadyJoined) {
      return HttpResponse.json(room, { status: 200 });
    }

    if (room.players.length >= room.config.maxPlayers) {
      return HttpResponse.json(
        {
          error: {
            code: "ROOM_FULL",
            message: "This room is full.",
          },
        },
        { status: 409 },
      );
    }

    room.players.push({
      id: account.id,
      name: account.username,
      eloRating: account.eloRating,
      avatarUrl: account.avatarUrl,
      isReady: false,
    });

    saveRooms(rooms);

    return HttpResponse.json(room, { status: 200 });
  }),

  // PATCH /api/rooms/:roomId - Update room configuration
  http.patch("/api/rooms/:roomId", async ({ request, params }) => {
    // 1. Identify authenticated user
    const account = getMockUserFromRequest(request);

    if (!account) {
      return unauthorized();
    }

    // 2. Find the room
    const roomId = Number(params.roomId);
    const rooms = getRooms();

    const room = rooms.find(
      (room) => room.roomId === roomId
    );

    if (!room) {
      return HttpResponse.json(
        {
          error: {
            code: "ROOM_NOT_FOUND",
            message: "Room not found.",
          },
        },
        { status: 404 },
      );
    }

    // 3. Only the host can update the room
    if (room.ownerId !== account.id) {
      return HttpResponse.json(
        {
          error: {
            code: "NOT_ROOM_OWNER",
            message: "Only the host can edit room settings.",
          },
        },
        { status: 403 },
      );
    }

    // 4. Room must be waiting
    if (room.status !== "waiting") {
      return HttpResponse.json(
        {
          error: {
            code: "ROOM_NOT_WAITING",
            message: "Room settings cannot be changed now.",
          },
        },
        { status: 409 },
      );
    }

    // 5. Read and validate new configuration
    const config = (await request.json()) as RoomConfig;

    if (
      !config ||
      ![2, 3, 4].includes(config.maxPlayers) ||
      !Number.isSafeInteger(config.maxTime) ||
      config.maxTime <= 0 ||
      !["random", "custom"].includes(config.paragraphMode) ||
      (config.paragraphMode === "random" &&
        !["easy", "medium", "hard"].includes(
          config.difficulty ?? "",
        )) ||
      (config.paragraphMode === "custom" &&
        (!config.paragraph?.trim() || config.difficulty !== null))
    ) {
      return HttpResponse.json(
        {
          error: {
            code: "INVALID_CONFIG",
            message: "Invalid room configuration.",
          },
        },
        { status: 400 },
      );
    }

    // 6. Cannot reduce capacity below current player count
    if (config.maxPlayers < room.players.length) {
      return HttpResponse.json(
        {
          error: {
            code: "INVALID_PLAYER_LIMIT",
            message: "Maximum players cannot be less than current players.",
          },
        },
        { status: 409 },
      );
    }

    // 7. Update configuration
    room.config = {
      paragraphMode: config.paragraphMode,
      difficulty:
        config.paragraphMode === "custom"
          ? null
          : config.difficulty,
      paragraph:
        config.paragraphMode === "custom"
          ? config.paragraph.trim()
          : "",
      maxTime: config.maxTime,
      maxPlayers: config.maxPlayers,
    };

    // 8. Reset all players' readiness
    room.players = room.players.map((player) => ({
      ...player,
      isReady: false,
    }));

    // 9. Save to mock storage
    saveRooms(rooms);

    // 10. Return the updated room
    return HttpResponse.json(room, { status: 200 });
  }),


  http.post("/api/rooms/:roomId/ready", async ({ params, request }) => {
    const user = getMockUserFromRequest(request);

    if (!user) {
      return HttpResponse.json(
        {
          error: {
            code: "UNAUTHENTICATED",
            message: "You must sign in first.",
          },
        },
        { status: 401 },
      );
    }

    const roomId = Number(params.roomId);
    const rooms = getRooms();
    const room = rooms.find((room) => room.roomId === roomId);

    if (!room) {
      return HttpResponse.json(
        {
          error: {
            code: "ROOM_NOT_FOUND",
            message: "Room not found.",
          },
        },
        { status: 404 },
      );
    }

    if (room.status !== "waiting") {
      return HttpResponse.json(
        {
          error: {
            code: "ROOM_NOT_WAITING",
            message: "This room is no longer waiting for players.",
          },
        },
        { status: 409 },
      );
    }

    const player = room.players.find((player) => player.id === user.id);

    if (!player) {
      return HttpResponse.json(
        {
          error: {
            code: "NOT_ROOM_PARTICIPANT",
            message: "You are not a participant in this room.",
          },
        },
        { status: 403 },
      );
    }

    const body = (await request.json()) as { isReady?: unknown };

    if (typeof body.isReady !== "boolean") {
      return HttpResponse.json(
        {
          error: {
            code: "INVALID_REQUEST",
            message: "isReady must be a boolean.",
          },
        },
        { status: 400 },
      );
    }

    player.isReady = body.isReady;

    saveRooms(rooms);

    const canStart =
      room.players.length >= 2 &&
      room.players.every((player) => player.isReady);

    return HttpResponse.json(
      {
        roomId: room.roomId,
        playerId: user.id,
        isReady: player.isReady,
        canStart,
      },
      { status: 200 },
    );
  }),

  // POST /api/rooms/:roomId/leave - Leave or close a room
  http.post("/api/rooms/:roomId/leave", ({ request, params }) => {
    // 1. Authenticate user
    const account = getMockUserFromRequest(request);

    if (!account) {
      return unauthorized();
    }

    // 2. Find room
    const roomId = Number(params.roomId);
    const rooms = getRooms();

    const room = rooms.find(
      (room) => room.roomId === roomId,
    );

    if (!room) {
      return HttpResponse.json(
        {
          error: {
            code: "ROOM_NOT_FOUND",
            message: "Room not found.",
          },
        },
        { status: 404 },
      );
    }

    // 3. Check room membership
    const isParticipant = room.players.some(
      (player) => player.id === account.id,
    );

    if (!isParticipant) {
      return HttpResponse.json(
        {
          error: {
            code: "NOT_ROOM_PARTICIPANT",
            message: "You are not a participant in this room.",
          },
        },
        { status: 403 },
      );
    }

    // 4. Only allow leaving a waiting room for now
    if (room.status !== "waiting") {
      return HttpResponse.json(
        {
          error: {
            code: "ROOM_NOT_WAITING",
            message: "You cannot leave the room during a race.",
          },
        },
        { status: 409 },
      );
    }

    // 5. Check whether the user is the host
    const isHost = room.ownerId === account.id;

    if (isHost) {
      // Host leaves: close the room for everyone.
      saveRooms(
        rooms.filter((item) => item.roomId !== roomId),
      );
    } else {
      // Participant leaves: remove only that player.
      room.players = room.players.filter(
        (player) => player.id !== account.id,
      );

      saveRooms(rooms);
    }

    // 6. Return the result
    return HttpResponse.json(
      {
        roomId,
        left: true,
        roomClosed: isHost,
      },
      { status: 200 },
    );
  }),

];
