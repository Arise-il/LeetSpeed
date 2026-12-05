
import { http, HttpResponse } from "msw";
import { roomHandlers } from "./roomHandlers";
import { friendsHandlers } from "./friendsHandlers";
// import { notificationHandlers } from "./notificationHandlers";
import {
  mockAccounts,
  getMockUserFromRequest,
  toPublicUser,
} from "./mockUsers";

const COOKIE_NAME = "leetspeed_mock_refresh";

export const handlers = [
  http.get("/api/leaderboard", ({ request }) => {
    if (!getMockUserFromRequest(request)) {
      return HttpResponse.json(
        { error: { code: "UNAUTHENTICATED", message: "Sign in to view the leaderboard." } },
        { status: 401 },
      );
    }

    const data = mockAccounts
      .slice()
      .sort((a, b) => b.eloRating - a.eloRating || a.id - b.id)
      .slice(0, 20)
      .map(({ id, username, avatarUrl, eloRating }) => ({
        id,
        username,
        avatarUrl,
        eloeloRating: eloRating,
      }));

    return HttpResponse.json({ data, page: 1, limit: 20, total: mockAccounts.length });
  }),

  // POST /auth/signin
  http.post("/auth/signin", async ({ request }) => {
    const { email, password } = (await request.json()) as {
      email: string;
      password: string;
    };

    const account = mockAccounts.find(
      (u) =>
        u.email.toLowerCase() === email.trim().toLowerCase() &&
        u.password === password,
    );

    if (!account) {
      return HttpResponse.json(
        {
          error: {
            code: "INVALID_CREDENTIALS",
            message: "Invalid email or password.",
          },
        },
        { status: 401 },
      );
    }

    return HttpResponse.json(
      {
        accessToken: `mock-access-token-${account.id}`,
        tokenType: "Bearer",
      },
      {
        status: 201,
        headers: {
          "Set-Cookie":
            `${COOKIE_NAME}=mock-refresh-token-${account.id}; ` +
            "Path=/; Max-Age=86400; SameSite=Lax",
        },
      },
    );
  }),


  // POST /auth/signup - Create a new account
  http.post("/auth/signup", async ({ request }) => {
    const body = (await request.json()) as {
      username?: string;
      email?: string;
      password?: string;
    };

    const username = body.username?.trim();
    const email = body.email?.trim().toLowerCase();
    const password = body.password;

    // Validate required fields
    if (!username || !email || !password) {
      return HttpResponse.json(
        {
          error: {
            code: "INVALID_REQUEST",
            message: "Username, email and password are required.",
          },
        },
        { status: 400 },
      );
    }

    // Check duplicate email
    const emailExists = mockAccounts.some(
      (account) => account.email.toLowerCase() === email,
    );

    if (emailExists) {
      return HttpResponse.json(
        {
          error: {
            code: "EMAIL_ALREADY_REGISTERED",
            message: "This email is already registered.",
          },
        },
        { status: 409 },
      );
    }

    // Check duplicate username
    const usernameExists = mockAccounts.some(
      (account) =>
        account.username.toLowerCase() === username.toLowerCase(),
    );

    if (usernameExists) {
      return HttpResponse.json(
        {
          error: {
            code: "USERNAME_ALREADY_TAKEN",
            message: "This username is already taken.",
          },
        },
        { status: 409 },
      );
    }

    // Generate a mock user ID
    const id =
      Math.max(0, ...mockAccounts.map((account) => account.id)) + 1;

    // Create mock account
    mockAccounts.push({
      id,
      username,
      email,
      password,
      avatarUrl: null,
      eloRating: 1000,
    });

    // Registration does NOT authenticate the user
    return HttpResponse.json(
      {
        message: "Account created successfully",
      },
      { status: 201 },
    );
  }),

  // POST /auth/refresh
  http.post("/auth/refresh", ({ cookies }) => {
    const account = mockAccounts.find(
      (user) =>
        cookies[COOKIE_NAME] ===
        `mock-refresh-token-${user.id}`,
    );

    if (!account) {
      return HttpResponse.json(
        {
          error: {
            code: "SESSION_EXPIRED",
            message: "Your session has expired.",
          },
        },
        { status: 401 },
      );
    }

    return HttpResponse.json(
      {
        accessToken: `mock-access-token-${account.id}`,
        tokenType: "Bearer",
      },
      { status: 200 },
    );
  }),

  // GET /users/me
  http.get("/users/me", ({ request }) => {
    const account = getMockUserFromRequest(request);

    if (!account) {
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

    return HttpResponse.json(
      toPublicUser(account),
      { status: 200 },
    );
  }),

  // POST /auth/logout
  http.post("/auth/logout", () => {
    return new HttpResponse(null, {
      status: 204,
      headers: {
        "Set-Cookie":
          `${COOKIE_NAME}=; Path=/; Max-Age=0; SameSite=Lax`,
      },
    });
  }),

  ...roomHandlers,
  ...friendsHandlers,
  // ...notificationHandlers,
];
