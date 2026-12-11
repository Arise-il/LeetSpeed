// UI authorization only: decoding does not verify the JWT signature.
export function isAdminToken(token: string | null): boolean {
  if (!token) return false;

  try {
    const parts = token.split(".");
    if (parts.length !== 3 || parts.some((part) => !part)) return false;

    const base64 = parts[1].replace(/-/g, "+").replace(/_/g, "/");
    const bytes = Uint8Array.from(atob(base64), (char) => char.charCodeAt(0));
    const payload: unknown = JSON.parse(new TextDecoder().decode(bytes));

    if (typeof payload !== "object" || payload === null) return false;
    return (
      "type" in payload &&
      payload.type === "access" &&
      "elor" in payload &&
      payload.elor === "N"
    );
  } catch {
    return false;
  }
}
