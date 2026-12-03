
import type { User } from "../types/auth";

type MockAccount = User & {
  password: string;
};

export const mockAccounts: MockAccount[] = [
  {
    id: 1,
    username: "Othman",
    email: "othman@gmail.com",
    password: "othman123",
    avatarUrl: null,
    eloRating: 1240,
  },
  {
    id: 2,
    username: "Ilyass",
    email: "ilyass@gmail.com",
    password: "ilyass123",
    avatarUrl: null,
    eloRating: 1150,
  },
];

export function getMockUserByToken(
  authorization: string | null,
) {
  const match = /^Bearer mock-access-token-(\d+)$/.exec(
    authorization ?? "",
  );

  if (!match) return null;

  return mockAccounts.find(
    (account) => account.id === Number(match[1]),
  ) ?? null;
}

export function getMockUserFromRequest(request: Request) {
  return getMockUserByToken(
    request.headers.get("Authorization"),
  );
}

export function toPublicUser(account: MockAccount): User {
  return {
    id: account.id,
    username: account.username,
    email: account.email,
    avatarUrl: account.avatarUrl,
    eloRating: account.eloRating,
  };
}
