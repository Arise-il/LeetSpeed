type ApiErrorResponse = {
  error?: {
    code?: string;
    message?: string;
  };
};

const errorMessages: Record<string, string> = {
  // Authentication
  VALIDATION_ERROR: "Please check the information you entered and try again.",
  INVALID_REQUEST: "Please check your information and try again.",
  INVALID_CREDENTIALS: "Incorrect email or password.",
  UNAUTHENTICATED: "Your session has expired. Please sign in again.",
  SESSION_EXPIRED: "Your session has expired. Please sign in again.",
  EMAIL_ALREADY_REGISTERED: "This email is already registered.",
  USERNAME_ALREADY_TAKEN: "This username is already taken.",
  TOO_MANY_ATTEMPTS: "Too many attempts. Please try again later.",

  EMAIL_NOT_VERIFIED: "Please verify your email before signing in.",
  INVALID_PASSWORD: "Your password does not meet the password requirements.",
  INVALID_VERIFICATION_TOKEN: "This verification link is invalid or has already been used.",
  VERIFICATION_TOKEN_EXPIRED: "This verification link has expired. Request a new one.",
  INVALID_RESET_TOKEN: "This password reset link is invalid or has already been used.",
  RESET_TOKEN_EXPIRED: "This password reset link has expired. Request a new one.",
  INTERNAL_ERROR: "The server encountered a problem. Please try again later.",
  SERVICE_UNAVAILABLE: "The service is temporarily unavailable. Please try again later.",

  // Private rooms
  INVALID_CONFIG: "Please check your room settings and try again.",
  NOT_ROOM_OWNER: "Only the host can perform this action.",
  NOT_ROOM_PARTICIPANT: "You are not a participant in this room.",
  ROOM_NOT_FOUND: "We couldn't find that room. Please check the code.",
  ROOM_FULL: "This room is full. Try another room.",
  ROOM_NOT_WAITING: "This room is no longer accepting changes.",
  ROOM_NOT_JOINABLE: "This room is no longer accepting players.",
  ALREADY_JOINED: "You're already in a room. Leave it before joining another.",
  ALREADY_IN_ROOM: "You're already in a room. Leave your current room before starting a new race or joining another room.",
  INVITE_ALREADY_EXISTS: "You've already invited this friend to this room.",
  INVITE_ALREADY_RESOLVED: "This invitation has already been handled.",
  INVALID_INVITE: "This invitation is invalid.",
  INVALID_PLAYER_LIMIT:
    "The player limit cannot be lower than the number of players already in the room.",
  PLAYERS_NOT_READY: "All players must be ready before starting.",
  NOT_ENOUGH_PLAYERS: "At least two players are required to start.",
  INVALID_ROOM_CODE: "Please enter a valid room code.",
  PARAGRAPH_NOT_FOUND: "The requested paragraph is no longer available.",
};

export class ApiError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

export async function throwApiError(
  response: Response,
): Promise<never> {
  let data: ApiErrorResponse | null = null;

  try {
    data = (await response.json()) as ApiErrorResponse;
  } catch {
    // The server may return an empty or non-JSON response.
  }

  const code = data?.error?.code ?? "UNKNOWN_ERROR";

  // FORBIDDEN is shared by multiple permission errors, not only account bans.
  // Use the backend's public message for this specific error response.
  if (response.status === 403 && code === "FORBIDDEN") {
    const serverMessage = data?.error?.message;
    const message =
      typeof serverMessage === "string" && serverMessage.trim()
        ? serverMessage.trim()
        : "You do not have permission to perform this action.";

    throw new ApiError(response.status, code, message);
  }

  const serverMessage = data?.error?.message;

  // Only translate known public validation messages. Do not expose arbitrary
  // server messages or treat every validation error as a password error.
  if (response.status === 400 && code === "VALIDATION_ERROR" && typeof serverMessage === "string") {
    const messages = serverMessage.trim().toLowerCase();
    if (messages === "password must be longer than or equal to 8 characters") {
      throw new ApiError(response.status, code, "Password must contain at least 8 characters.");
    }
    if (messages === "password must be shorter than or equal to 1024 characters") {
      throw new ApiError(response.status, code, "Password must contain at most 1024 characters.");
    }
  }

  // Admin paragraph editing also uses PARAGRAPH_NOT_FOUND. Only show room
  // creation advice for the two missing-random-paragraph messages.
  if (response.status === 404 && code === "PARAGRAPH_NOT_FOUND" && typeof serverMessage === "string") {
    const normalized = serverMessage.trim().toLowerCase().replace(/\.$/, "");
    if (normalized === "no paragraphs available for this difficulty" || normalized === "no paragraph found") {
      throw new ApiError(response.status, code, "No paragraphs are available for this difficulty. Please choose another difficulty or enter a custom paragraph.");
    }
  }

  const message =
    errorMessages[code] ??
    (response.status >= 500
      ? "The server encountered a problem. Please try again later."
      : "Something went wrong. Please try again.");

  throw new ApiError(response.status, code, message);
}

export function getErrorMessage(error: unknown): string {
  if (error instanceof ApiError) {
    return error.message;
  }

  if (error instanceof TypeError) {
    return "Connection failed. Please check your internet and try again.";
  }

  if (error instanceof Error) {
    return error.message;
  }

  return "Something went wrong. Please try again.";
}
