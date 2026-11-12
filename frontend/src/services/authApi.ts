
import type {
  SigninRequest,
  SigninResponse,
  SignUpRequest,
  User,
} from "../types/auth";

import { apiClient } from "./apiClient";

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
    throw new Error(`Failed to sign in: ${response.status}`);
  }

  return (await response.json()) as SigninResponse;
}

export async function signup(
  credentials: SignUpRequest,
): Promise<SigninResponse> {
  const response = await fetch("/auth/signup", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    credentials: "include",
    body: JSON.stringify(credentials),
  });

  if (!response.ok) {
    throw new Error(`Failed to sign up: ${response.status}`);
  }

  return (await response.json()) as SigninResponse;
}

export async function getCurrentUser(): Promise<User> {
  const response = await apiClient("/users/me");

  if (!response.ok) {
    throw new Error(
      `Failed to get user profile: ${response.status}`,
    );
  }

  return (await response.json()) as User;
}

export async function signout(): Promise<void> {
  const response = await fetch("/auth/logout", {
    method: "POST",
    credentials: "include",
  });

  if (!response.ok) {
    throw new Error(`Failed to sign out: ${response.status}`);
  }
}
