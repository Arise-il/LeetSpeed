import http from "node:http";
import { pathToFileURL } from "node:url";
import { mockPlayerProfile } from "./seed.mjs";

// Each server instance represents one demo account. No authentication or database.
export function createProfileServer() {
  let profile = structuredClone(mockPlayerProfile);
  return http.createServer(async (request, response) => {
    response.setHeader("Access-Control-Allow-Origin", "*");
    response.setHeader("Access-Control-Allow-Methods", "GET, PATCH, OPTIONS");
    response.setHeader("Access-Control-Allow-Headers", "Accept, Content-Type");
    response.setHeader("Content-Type", "application/json; charset=utf-8");
    response.setHeader("Cache-Control", "no-store");
    const send = (status, body) => { response.writeHead(status); response.end(JSON.stringify(body)); };
    if (request.method === "OPTIONS") { response.writeHead(204); return response.end(); }
    if (new URL(request.url, "http://localhost").pathname !== "/api/profile") return send(404, { message: "Endpoint not found" });
    if (request.method === "GET") return send(200, profile);
    if (request.method !== "PATCH") {
      response.setHeader("Allow", "GET, PATCH, OPTIONS");
      return send(405, { message: "Method not allowed" });
    }
    if (!request.headers["content-type"]?.toLowerCase().startsWith("application/json")) return send(415, { message: "Send application/json." });
    try {
      // A 5 MiB avatar becomes about 6.7 MiB in base64 JSON.
      const chunks = [];
      let size = 0;
      for await (const chunk of request) {
        size += chunk.length;
        if (size > 8 * 1024 * 1024) { send(413, { message: "Request is too large." }); return; }
        chunks.push(chunk);
      }
      let body;
      try { body = JSON.parse(Buffer.concat(chunks).toString("utf8")); }
      catch { return send(400, { message: "Invalid JSON." }); }
      if (!body || typeof body !== "object" || Array.isArray(body)) return send(400, { message: "Expected a profile update object." });
      const keys = Object.keys(body);
      if (!keys.length || keys.some(key => !["displayName", "avatarUrl"].includes(key))) return send(400, { message: "Only displayName and avatarUrl can be edited." });
      if ("displayName" in body && (typeof body.displayName !== "string" || !body.displayName.trim() || body.displayName.trim().length > 40)) return send(400, { message: "Display name must contain 1–40 characters." });
      if ("avatarUrl" in body && body.avatarUrl !== null) {
        const match = typeof body.avatarUrl === "string" && /^data:image\/(jpeg|png|webp);base64,([A-Za-z0-9+/]+={0,2})$/.exec(body.avatarUrl);
        if (!match) return send(400, { message: "Avatar must be a JPG, PNG, or WebP data URL, or null." });
        if (Buffer.from(match[2], "base64").length > 5 * 1024 * 1024) return send(413, { message: "Choose an image no larger than 5 MB." });
      }
      profile = { ...profile,
        ...("displayName" in body ? { displayName: body.displayName.trim() } : {}),
        ...("avatarUrl" in body ? { avatarUrl: body.avatarUrl } : {}),
      };
      return send(200, profile);
    } catch {
      if (!response.headersSent) send(500, { message: "Could not save the profile." });
    }
  });
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const port = Number(process.env.MOCK_PROFILE_PORT || 3002);
  createProfileServer().listen(port, "127.0.0.1", () => console.log(`Mock profile API: http://localhost:${port}/api/profile`));
}
