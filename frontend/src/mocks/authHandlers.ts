import { http, HttpResponse } from "msw";

function error(code: string, message: string, status = 400) {
  return HttpResponse.json({ error: { code, message } }, { status });
}

function message(message: string, status = 200) {
  return HttpResponse.json({ message }, { status });
}

async function readBody(request: Request): Promise<Record<string, unknown>> {
  try {
    const body: unknown = await request.json();
    return body && typeof body === "object" && !Array.isArray(body)
      ? (body as Record<string, unknown>) : {};
  } catch {
    return {};
  }
}

const usedTokens = new Set<string>();

function emailHandler(text: string) {
  return async ({ request }: { request: Request }) => {
    const { email } = await readBody(request);
    if (typeof email !== "string" || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      return error("INVALID_REQUEST", "Enter a valid email address.");
    }
    // Test fixtures only: never send real email.
    if (email.trim().toLowerCase() === "limited@example.com") {
      return HttpResponse.json(
        { error: { code: "TOO_MANY_ATTEMPTS", message: "Try again later." } },
        { status: 429, headers: { "Retry-After": "60" } },
      );
    }
    if (email.trim().toLowerCase() === "unavailable@example.com") {
      return error("SERVICE_UNAVAILABLE", "Service unavailable.", 503);
    }
    return message(text, 202);
  };
}

export const authHandlers = [
  http.post("/api/auth/verify-email", async ({ request }) => {
    const { token } = await readBody(request);
    if (typeof token !== "string" || !token.trim()) {
      return error("INVALID_REQUEST", "Token is required.");
    }
    if (token === "expired-verification-token") {
      return error("VERIFICATION_TOKEN_EXPIRED", "Verification link expired.");
    }
    if (token !== "valid-verification-token" || usedTokens.has(token)) {
      return error("INVALID_VERIFICATION_TOKEN", "Invalid verification link.");
    }
    usedTokens.add(token);
    return message("Email verified successfully.");
  }),
  http.post("/api/auth/resend-verification", emailHandler(
    "If eligible, a verification email will be sent.",
  )),
  http.post("/api/auth/forgot-password", emailHandler(
    "If an eligible account exists, a password reset link will be sent to your email.",
  )),
  http.post("/api/auth/reset-password", async ({ request }) => {
    const { token, newPassword } = await readBody(request);
    if (typeof token !== "string" || !token.trim() || typeof newPassword !== "string" || !newPassword) {
      return error("INVALID_REQUEST", "Token and password are required.");
    }
    if (token === "expired-reset-token") {
      return error("RESET_TOKEN_EXPIRED", "Reset link expired.");
    }
    if (token !== "valid-reset-token" || usedTokens.has(token)) {
      return error("INVALID_RESET_TOKEN", "Invalid reset link.");
    }
    // Illustrative mock policy; replace with the confirmed backend policy.
    if (newPassword.length < 8) {
      return error("INVALID_PASSWORD", "Password does not meet requirements.");
    }
    usedTokens.add(token);
    return message("Password reset successfully.");
  }),
];
