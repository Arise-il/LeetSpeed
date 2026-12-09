
import type {
  SigninRequest,
  SigninResponse,
  SignupRequest,
  SignupResponse,
  User,
  VerifyEmailRequest,
  ResendVerificationRequest,
  ForgotPasswordRequest,
  ResetPasswordRequest,
  AuthMessageResponse,
} from "../types/auth";

import { apiClient } from "./apiClient";
import { throwApiError } from "./apiError";

export async function signin(
  credentials: SigninRequest,
): Promise<SigninResponse> {
  const response = await fetch("/api/auth/signin", {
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
  const response = await fetch("/api/auth/signup", {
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
  const response = await apiClient("/api/users/me");

  if (!response.ok) {
    await throwApiError(response);
  }

  return (await response.json()) as User;
}

export async function signout(
  accessToken: string
): Promise<void> {
  const response = await fetch("/api/auth/logout",
    {
      method: "POST",
      credentials: "include",
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    }
  );

  if (!response.ok) {
    await throwApiError(response);
  }
}

// Public email verification and password recovery endpoints.
async function postAuthMessage(
  path: string,
  payload: VerifyEmailRequest | ResendVerificationRequest | ForgotPasswordRequest | ResetPasswordRequest,
): Promise<AuthMessageResponse> {
  const response = await fetch(path, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });

  if (!response.ok) {
    await throwApiError(response);
  }

  return (await response.json()) as AuthMessageResponse;
}

export function verifyEmail(payload: VerifyEmailRequest): Promise<AuthMessageResponse> {
  return postAuthMessage("/api/auth/verify-email", payload);
}

export function resendVerification(payload: ResendVerificationRequest): Promise<AuthMessageResponse> {
  return postAuthMessage("/api/auth/resend-verification", payload);
}

export function forgotPassword(payload: ForgotPasswordRequest): Promise<AuthMessageResponse> {
  return postAuthMessage("/api/auth/forgot-password", payload);
}

export function resetPassword(payload: ResetPasswordRequest): Promise<AuthMessageResponse> {
  return postAuthMessage("/api/auth/reset-password", payload);
}
