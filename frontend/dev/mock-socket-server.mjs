import { createServer } from "node:http";
import { Server } from "socket.io";

const PORT = 3001;
const WARNING_MS = 3000;
const EXPIRATION_MS = 15000;

function readClaims(token) {
  if (typeof token !== "string") return null;

  const parts = token.split(".");
  if (parts.length !== 3) return null;

  try {
    const payload = JSON.parse(
      Buffer.from(parts[1], "base64url").toString("utf8")
    );

    if (typeof payload.sub !== "string" &&
        typeof payload.sub !== "number") return null;

    if (!Number.isFinite(payload.exp) ||
        payload.exp <= Date.now() / 1000) return null;

    return {
      userId: String(payload.sub),
      exp: payload.exp,
    };
  } catch {
    return null;
  }
}

const httpServer = createServer();

const io = new Server(httpServer, {
  cors: {
    origin: "http://localhost:5173",
    credentials: true,
  },
});

io.use((socket, next) => {
  const claims = readClaims(socket.handshake.auth?.token);

  if (!claims) {
    return next(new Error("Unauthorized"));
  }

  socket.data.userId = claims.userId;
  socket.data.tokenExp = claims.exp;

  next();
});

io.on("connection", (socket) => {
  console.log("[mock] Connected:", socket.id);

  let warningTimer;
  let expirationTimer;

  function scheduleExpiration() {
    clearTimeout(warningTimer);
    clearTimeout(expirationTimer);

    const expiresAt = Math.floor(
      (Date.now() + EXPIRATION_MS) / 1000
    );

    warningTimer = setTimeout(() => {
      console.log("[mock] auth:expiring");
      socket.emit("auth:expiring", { expiresAt });
    }, WARNING_MS);

    expirationTimer = setTimeout(() => {
      console.log("[mock] auth:expired");
      socket.emit("auth:expired");
      socket.disconnect(true);
    }, EXPIRATION_MS);

    return expiresAt;
  }

  socket.on("auth:refresh", ({ token } = {}) => {
    const claims = readClaims(token);

    if (
      !claims ||
      claims.userId !== socket.data.userId ||
      claims.exp <= socket.data.tokenExp
    ) {
      socket.emit("auth:refresh_failed", {
        message: "Invalid renewal token",
      });
      return;
    }

    socket.data.tokenExp = claims.exp;

    const expiresAt = scheduleExpiration();

    console.log("[mock] auth:refreshed");
    socket.emit("auth:refreshed", { expiresAt });
  });

  socket.on("disconnect", (reason) => {
    clearTimeout(warningTimer);
    clearTimeout(expirationTimer);
    console.log("[mock] Disconnected:", reason);
  });

  scheduleExpiration();
});

httpServer.listen(PORT, "127.0.0.1", () => {
  console.log(`[mock] Socket.IO listening on localhost:${PORT}`);
});
