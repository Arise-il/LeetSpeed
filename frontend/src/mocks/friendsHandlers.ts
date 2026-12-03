import { http, HttpResponse } from "msw";
import { getMockUserFromRequest, mockAccounts } from "./mockUsers";

type MockPlayer = {
  userId: number;
  username: string;
  eloRating: number;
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

const initialData: MockData = {
  players: [
    { userId: 101, username: "Aziz", eloRating: 1160, isOnline: true },
    { userId: 102, username: "Yassine", eloRating: 1080, isOnline: false },
    { userId: 103, username: "Abdo", eloRating: 1320, isOnline: true },
    { userId: 104, username: "Hamza", eloRating: 1410, isOnline: false },
    { userId: 105, username: "Nassim", eloRating: 1190, isOnline: true },
    { userId: 106, username: "Sara", eloRating: 1250, isOnline: true },
    { userId: 107, username: "TestPlayer", eloRating: 1000, isOnline: true },
  ],

  friendships: [
    [1, 2],
    [1, 101],
    [1, 102],
    [1, 103],
    [1, 104],
  ],

  requests: [
    {
      requestId: 1,
      senderUserId: 105,
      receiverUserId: 1,
      status: "pending",
      createdAt: "2026-11-17T12:00:00.000Z",
    },
    {
      requestId: 2,
      senderUserId: 106,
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
      // Restore initial data if storage is corrupted.
    }
  }

  const data = structuredClone(initialData);
  saveData(data);

  return data;
}

function saveData(data: MockData) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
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

function apiError(code: string, message: string, status: number) {
  return HttpResponse.json({ error: { code, message } }, { status });
}

// Combine registered accounts and demo players.
function getPlayers(data: MockData): MockPlayer[] {
  const accounts: MockPlayer[] = mockAccounts.map((account) => ({
    userId: account.id,
    username: account.username,
    eloRating: account.eloRating,
    isOnline: true,
  }));

  const accountIds = new Set(accounts.map((player) => player.userId));

  return [
    ...accounts,
    ...data.players.filter((player) => !accountIds.has(player.userId)),
  ];
}

function getPlayer(data: MockData, userId: number) {
  return getPlayers(data).find((player) => player.userId === userId);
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
      (first === a && second === b) || (first === b && second === a),
  );
}

function getPendingRequest(data: MockData, a: number, b: number) {
  return data.requests.find(
    (item) =>
      item.status === "pending" &&
      ((item.senderUserId === a && item.receiverUserId === b) ||
        (item.senderUserId === b && item.receiverUserId === a)),
  );
}

export const friendsHandlers = [
  // GET /friends
  http.get("*/friends", ({ request }) => {
    const account = getMockUserFromRequest(request);
    if (!account) return unauthorized();

    const pagination = getPagination(new URL(request.url), 5);

    if (!pagination) {
      return apiError(
        "INVALID_PAGINATION",
        "Invalid pagination parameters.",
        400,
      );
    }

    const data = getData();

    const friends = data.friendships
      .filter(([a, b]) => a === account.id || b === account.id)
      .map(([a, b]) => (a === account.id ? b : a))
      .map((id) => getPlayer(data, id))
      .filter((player): player is MockPlayer => player !== undefined);

    return HttpResponse.json(
      paginate(friends, pagination.page, pagination.limit),
    );
  }),

  // GET /friends/requests
  http.get("*/friends/requests", ({ request }) => {
    const account = getMockUserFromRequest(request);
    if (!account) return unauthorized();

    const pagination = getPagination(new URL(request.url), 2);

    if (!pagination) {
      return apiError(
        "INVALID_PAGINATION",
        "Invalid pagination parameters.",
        400,
      );
    }

    const data = getData();

    const requests = data.requests
      .filter(
        (item) =>
          item.receiverUserId === account.id && item.status === "pending",
      )
      .map((item) => {
        const sender = getPlayer(data, item.senderUserId);

        if (!sender) return null;

        return {
          requestId: item.requestId,
          sender: {
            userId: sender.userId,
            username: sender.username,
            eloRating: sender.eloRating,
          },
          createdAt: item.createdAt,
        };
      })
      .filter((item) => item !== null);

    return HttpResponse.json(
      paginate(requests, pagination.page, pagination.limit),
    );
  }),

  // GET /users/search
  http.get("*/users/search", ({ request }) => {
    const account = getMockUserFromRequest(request);
    if (!account) return unauthorized();

    const url = new URL(request.url);

    const username =
      url.searchParams.get("username")?.trim().toLowerCase() ?? "";

    const pagination = getPagination(url, 5);

    if (!pagination) {
      return apiError(
        "INVALID_PAGINATION",
        "Invalid pagination parameters.",
        400,
      );
    }

    const data = getData();

    const players = getPlayers(data)
      .filter(
        (player) =>
          player.userId !== account.id &&
          player.username.toLowerCase().includes(username),
      )
      .map((player) => {
        const pending = getPendingRequest(data, account.id, player.userId);

        let relationship:
          | "none"
          | "friends"
          | "outgoing_pending"
          | "incoming_pending" = "none";

        if (areFriends(data, account.id, player.userId)) {
          relationship = "friends";
        } else if (pending) {
          relationship =
            pending.senderUserId === account.id
              ? "outgoing_pending"
              : "incoming_pending";
        }

        return {
          userId: player.userId,
          username: player.username,
          eloRating: player.eloRating,
          relationship,
        };
      });

    return HttpResponse.json(
      paginate(players, pagination.page, pagination.limit),
    );
  }),

  // POST /friends/requests
  http.post("*/friends/requests", async ({ request }) => {
    const account = getMockUserFromRequest(request);
    if (!account) return unauthorized();

    let body: unknown;

    try {
      body = await request.json();
    } catch {
      return apiError("INVALID_REQUEST", "Invalid JSON body.", 400);
    }

    const receiverId =
      body !== null && typeof body === "object" && "receiverUserId" in body
        ? body.receiverUserId
        : undefined;

    const data = getData();

    if (
      typeof receiverId !== "number" ||
      !Number.isSafeInteger(receiverId) ||
      receiverId === account.id ||
      !getPlayer(data, receiverId)
    ) {
      return apiError(
        "INVALID_RECEIVER",
        "Invalid friend request receiver.",
        400,
      );
    }

    if (
      areFriends(data, account.id, receiverId) ||
      getPendingRequest(data, account.id, receiverId)
    ) {
      return apiError(
        "REQUEST_CONFLICT",
        "Friendship or request already exists.",
        409,
      );
    }

    const newRequest: MockRequest = {
      requestId:
        Math.max(0, ...data.requests.map((item) => item.requestId)) + 1,
      senderUserId: account.id,
      receiverUserId: receiverId,
      status: "pending",
      createdAt: new Date().toISOString(),
    };

    data.requests.push(newRequest);
    saveData(data);

    return HttpResponse.json(newRequest, {
      status: 201,
    });
  }),

  // POST /friends/requests/:id/accept
  http.post("*/friends/requests/:id/accept", ({ request, params }) => {
    const account = getMockUserFromRequest(request);
    if (!account) return unauthorized();

    const data = getData();

    const friendRequest = data.requests.find(
      (item) =>
        item.requestId === Number(params.id) &&
        item.receiverUserId === account.id &&
        item.status === "pending",
    );

    if (!friendRequest) {
      return apiError(
        "REQUEST_NOT_FOUND",
        "Pending friend request not found.",
        404,
      );
    }

    friendRequest.status = "accepted";

    if (!areFriends(data, account.id, friendRequest.senderUserId)) {
      data.friendships.push([account.id, friendRequest.senderUserId]);
    }

    saveData(data);

    return HttpResponse.json({
      requestId: friendRequest.requestId,
      status: "accepted",
      friendUserId: friendRequest.senderUserId,
    });
  }),

  // POST /friends/requests/:id/decline
  http.post("*/friends/requests/:id/decline", ({ request, params }) => {
    const account = getMockUserFromRequest(request);
    if (!account) return unauthorized();

    const data = getData();

    const friendRequest = data.requests.find(
      (item) =>
        item.requestId === Number(params.id) &&
        item.receiverUserId === account.id &&
        item.status === "pending",
    );

    if (!friendRequest) {
      return apiError(
        "REQUEST_NOT_FOUND",
        "Pending friend request not found.",
        404,
      );
    }

    friendRequest.status = "declined";
    saveData(data);

    return HttpResponse.json({
      requestId: friendRequest.requestId,
      status: "declined",
    });
  }),

  // DELETE /friends/:userId
  http.delete("*/friends/:userId", ({ request, params }) => {
    const account = getMockUserFromRequest(request);
    if (!account) return unauthorized();

    const friendId = Number(params.userId);
    const data = getData();

    if (
      !Number.isSafeInteger(friendId) ||
      !areFriends(data, account.id, friendId)
    ) {
      return apiError("FRIEND_NOT_FOUND", "Friend not found.", 404);
    }

    data.friendships = data.friendships.filter(
      ([a, b]) =>
        !(
          (a === account.id && b === friendId) ||
          (a === friendId && b === account.id)
        ),
    );

    saveData(data);

    return new HttpResponse(null, {
      status: 204,
    });
  }),
];
