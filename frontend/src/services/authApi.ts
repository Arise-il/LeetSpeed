
import type {
  SigninRequest,
  SigninResponse,
  SignupRequest,
  SignupResponse,
  User,
} from "../types/auth";

import { apiClient } from "./apiClient";
import { throwApiError } from "./apiError";

export async function signin(
  credentials: SigninRequest,
): Promise<SigninResponse> {
  const response = await fetch("/auth/signin", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    credentials: "include",
    body: JSON.stringify(credentials),
  });

  if (!response.ok) {
    await throwApiError(response);
  }

  return (await response.json()) as SigninResponse;
}

export async function signup(
  credentials: SignupRequest,
): Promise<SignupResponse> {
  const response = await fetch("/auth/signup", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(credentials),
  });

  if (!response.ok) {
    await throwApiError(response);
  }

  return (await response.json()) as SignupResponse;
}

export async function getCurrentUser(): Promise<User> {
  const response = await apiClient("http://localhost:3000/api/users/me");

  if (!response.ok) {
    await throwApiError(response);
  }

  return (await response.json()) as User;
}

export async function signout(): Promise<void> {
  const response = await fetch("/auth/logout", {
    method: "POST",
    credentials: "include",
  });

  if (!response.ok) {
    await throwApiError(response);
  }
}
