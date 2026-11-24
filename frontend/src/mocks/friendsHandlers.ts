
import { http, HttpResponse } from "msw";

type MockPlayer = {
  userId: number;
  username: string;
  rating: number;
  isOnline: boolean;
};

type MockRequest = {
  requestId: number;
  senderUserId: number;
  receiverUserId: number;
  status: "pending" | "accepted" | "declined";
  createdAt: string;
};

type MockData = {
  players: MockPlayer[];
  friendships: [number, number][];
  requests: MockRequest[];
};

const STORAGE_KEY = "leetspeed_mock_friends";

// Temporary mock identity. We will connect this to our existing
// MSW authentication state before testing with multiple accounts.
const CURRENT_USER_ID = 1;

const initialData: MockData = {
  players: [
    { userId: 1, username: "Othman", rating: 1240, isOnline: true },
    { userId: 2, username: "Ilyass", rating: 1150, isOnline: true },
    { userId: 3, username: "Aziz", rating: 1160, isOnline: true },
    { userId: 4, username: "Yassine", rating: 1080, isOnline: false },
    { userId: 5, username: "Abdo", rating: 1320, isOnline: true },
    { userId: 6, username: "Hamza", rating: 1410, isOnline: false },
    { userId: 7, username: "Nassim", rating: 1190, isOnline: true },
    { userId: 8, username: "Sara", rating: 1250, isOnline: true },
    { userId: 9, username: "TestPlayer", rating: 1000, isOnline: true },
  ],
  friendships: [
    [1, 2],
    [1, 3],
    [1, 4],
    [1, 5],
    [1, 6],
  ],
  requests: [
    {
      requestId: 1,
      senderUserId: 7,
      receiverUserId: 1,
      status: "pending",
      createdAt: "2026-11-17T12:00:00.000Z",
    },
    {
      requestId: 2,
      senderUserId: 8,
      receiverUserId: 1,
      status: "pending",
      createdAt: "2026-11-17T13:00:00.000Z",
    },
  ],
};

function getData(): MockData {
  const saved = localStorage.getItem(STORAGE_KEY);

  if (saved) {
    try {
      return JSON.parse(saved) as MockData;
    } catch {
      // Restore the initial data if storage is corrupted.
    }
  }

  const data = structuredClone(initialData);
  saveData(data);

  return data;
}

function saveData(data: MockData) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
}

function paginate<T>(items: T[], page: number, limit: number) {
  const total = items.length;

  return {
    items: items.slice((page - 1) * limit, page * limit),
    page,
    limit,
    total,
    totalPages: Math.ceil(total / limit),
  };
}

function getPagination(url: URL, defaultLimit: number) {
  const page = Number(url.searchParams.get("page") ?? 1);
  const limit = Number(url.searchParams.get("limit") ?? defaultLimit);

  if (
    !Number.isSafeInteger(page) ||
    !Number.isSafeInteger(limit) ||
    page < 1 ||
    limit < 1 ||
    limit > 100
  ) {
    return null;
  }

  return { page, limit };
}

function areFriends(data: MockData, a: number, b: number) {
  return data.friendships.some(
    ([first, second]) =>
      (first === a && second === b) ||
      (first === b && second === a)
  );
}

function getPendingRequest(data: MockData, a: number, b: number) {
  return data.requests.find(
    (request) =>
      request.status === "pending" &&
      ((request.senderUserId === a && request.receiverUserId === b) ||
        (request.senderUserId === b && request.receiverUserId === a))
  );
}

export const friendsHandlers = [
  // GET /friends
  http.get("*/friends", ({ request }) => {
    const pagination = getPagination(new URL(request.url), 5);

    if (!pagination) {
      return HttpResponse.json(
        { message: "Invalid pagination parameters" },
        { status: 400 }
      );
    }

    const data = getData();

    const friends = data.friendships
      .filter(([a, b]) => a === CURRENT_USER_ID || b === CURRENT_USER_ID)
      .map(([a, b]) => (a === CURRENT_USER_ID ? b : a))
      .map((id) => data.players.find((player) => player.userId === id))
      .filter((player): player is MockPlayer => player !== undefined);

    return HttpResponse.json(paginate(
      friends,
      pagination.page,
      pagination.limit
    ));
  }),

  // GET /friends/requests
  http.get("*/friends/requests", ({ request }) => {
    const pagination = getPagination(new URL(request.url), 2);

    if (!pagination) {
      return HttpResponse.json(
        { message: "Invalid pagination parameters" },
        { status: 400 }
      );
    }

    const data = getData();

    const requests = data.requests
      .filter(
        (item) =>
          item.receiverUserId === CURRENT_USER_ID &&
          item.status === "pending"
      )
      .map((item) => {
        const sender = data.players.find(
          (player) => player.userId === item.senderUserId
        );

        return sender
          ? {
            requestId: item.requestId,
            sender: {
              userId: sender.userId,
              username: sender.username,
              rating: sender.rating,
            },
            createdAt: item.createdAt,
          }
          : null;
      })
      .filter((item) => item !== null);

    return HttpResponse.json(paginate(
      requests,
      pagination.page,
      pagination.limit
    ));
  }),

  // GET /users/search
  http.get("*/users/search", ({ request }) => {
    const url = new URL(request.url);
    const username = url.searchParams.get("username")?.trim() ?? "";
    const pagination = getPagination(url, 5);

    if (!pagination) {
      return HttpResponse.json(
        { message: "Invalid pagination parameters" },
        { status: 400 }
      );
    }

    const data = getData();

    const players = data.players
      .filter(
        (player) =>
          player.userId !== CURRENT_USER_ID &&
          player.username.toLowerCase().includes(username.toLowerCase())
      )
      .map((player) => {
        const pending = getPendingRequest(
          data,
          CURRENT_USER_ID,
          player.userId
        );

        let relationship:
          | "none"
          | "friends"
          | "outgoing_pending"
          | "incoming_pending" = "none";

        if (areFriends(data, CURRENT_USER_ID, player.userId)) {
          relationship = "friends";
        } else if (pending) {
          relationship =
            pending.senderUserId === CURRENT_USER_ID
              ? "outgoing_pending"
              : "incoming_pending";
        }

        return {
          userId: player.userId,
          username: player.username,
          rating: player.rating,
          relationship,
        };
      });

    return HttpResponse.json(paginate(
      players,
      pagination.page,
      pagination.limit
    ));
  }),

  // POST /friends/requests
  http.post("*/friends/requests", async ({ request }) => {
    const body = (await request.json()) as {
      receiverUserId?: number;
    };

    const data = getData();
    const receiverId = body.receiverUserId;

    if (
      typeof receiverId !== "number" ||
      !Number.isSafeInteger(receiverId) ||
      !data.players.some((player) => player.userId === receiverId) ||
      receiverId === CURRENT_USER_ID
    ) {
      return HttpResponse.json(
        { message: "Invalid receiver" },
        { status: 400 }
      );
    }

    if (
      areFriends(data, CURRENT_USER_ID, receiverId) ||
      getPendingRequest(data, CURRENT_USER_ID, receiverId)
    ) {
      return HttpResponse.json(
        { message: "Friendship or request already exists" },
        { status: 409 }
      );
    }

    const newRequest: MockRequest = {
      requestId: Math.max(0, ...data.requests.map((r) => r.requestId)) + 1,
      senderUserId: CURRENT_USER_ID,
      receiverUserId: receiverId,
      status: "pending",
      createdAt: new Date().toISOString(),
    };

    data.requests.push(newRequest);
    saveData(data);

    return HttpResponse.json(newRequest, { status: 201 });
  }),

  // POST /friends/requests/:id/accept
  http.post(
    "*/friends/requests/:id/accept",
    ({ params }) => {
      const data = getData();

      const friendRequest = data.requests.find(
        (item) =>
          item.requestId === Number(params.id) &&
          item.receiverUserId === CURRENT_USER_ID &&
          item.status === "pending"
      );

      if (!friendRequest) {
        return HttpResponse.json(
          { message: "Friend request not found" },
          { status: 404 }
        );
      }

      friendRequest.status = "accepted";

      data.friendships.push([
        CURRENT_USER_ID,
        friendRequest.senderUserId,
      ]);

      saveData(data);

      return HttpResponse.json({
        requestId: friendRequest.requestId,
        status: "accepted",
        friendUserId: friendRequest.senderUserId,
      });
    }
  ),

  // POST /friends/requests/:id/decline
  http.post(
    "*/friends/requests/:id/decline",
    ({ params }) => {
      const data = getData();

      const friendRequest = data.requests.find(
        (item) =>
          item.requestId === Number(params.id) &&
          item.receiverUserId === CURRENT_USER_ID &&
          item.status === "pending"
      );

      if (!friendRequest) {
        return HttpResponse.json(
          { message: "Friend request not found" },
          { status: 404 }
        );
      }

      friendRequest.status = "declined";
      saveData(data);

      return HttpResponse.json({
        requestId: friendRequest.requestId,
        status: "declined",
      });
    }
  ),

  // DELETE /friends/:userId
  http.delete("*/friends/:userId", ({ params }) => {
    const friendId = Number(params.userId);
    const data = getData();

    if (!areFriends(data, CURRENT_USER_ID, friendId)) {
      return HttpResponse.json(
        { message: "Friend not found" },
        { status: 404 }
      );
    }

    data.friendships = data.friendships.filter(
      ([a, b]) =>
        !(
          (a === CURRENT_USER_ID && b === friendId) ||
          (a === friendId && b === CURRENT_USER_ID)
        )
    );

    saveData(data);

    return new HttpResponse(null, { status: 204 });
  }),
];
