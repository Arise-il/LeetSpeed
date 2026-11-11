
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
          rating: account.rating,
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
      rating: account.rating,
      avatarUrl: account.avatarUrl,
      isReady: false,
    });

    saveRooms(rooms);

    return HttpResponse.json(room, { status: 200 });
  }),
];
