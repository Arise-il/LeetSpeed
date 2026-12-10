
type ApiErrorResponse = {
  error?: {
    code?: string;
    message?: string;
  };
};

const errorMessages: Record<string, string> = {
  // Authentication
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
  INVITE_ALREADY_EXISTS: "You've already invited this friend to this room.",
  INVITE_ALREADY_RESOLVED: "This invitation has already been handled.",
  INVALID_INVITE: "This room invitation is invalid.",
  INVALID_PLAYER_LIMIT:
    "The player limit cannot be lower than the number of players already in the room.",
  PLAYERS_NOT_READY: "All players must be ready before starting.",
  NOT_ENOUGH_PLAYERS: "At least two players are required to start.",
  INVALID_ROOM_CODE: "Please enter a valid room code.",

  // Matchmaking
  ALREADY_IN_ROOM: "Leave your current room before starting a Quick Race.",
  QUEUE_MISMATCH: "Your matchmaking session has changed. Please try again.",
  NO_PARAGRAPH_AVAILABLE: "No race paragraph is available. Please try again later.",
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

