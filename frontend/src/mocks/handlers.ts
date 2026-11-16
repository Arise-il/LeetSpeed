
import { http, HttpResponse } from "msw";
import { roomHandlers } from "./roomHandlers";
import {
  mockAccounts,
  getMockUserFromRequest,
  toPublicUser,
} from "./mockUsers";

const COOKIE_NAME = "leetspeed_mock_refresh";

export const handlers = [
  // POST /auth/signin
  http.post("/auth/signin", async ({ request }) => {
    const { email, password } = (await request.json()) as {
      email: string;
      password: string;
    };

    const account = mockAccounts.find(
      (user) =>
        user.email === email &&
        user.password === password,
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
];
