import { io } from "socket.io-client";

// One shared socket for the entire authenticated frontend session.
// Set VITE_SOCKET_URL if the Socket.IO server is not on localhost:3000.
export const socket = io(
  import.meta.env.VITE_SOCKET_URL ?? "http://localhost:3000",
  { autoConnect: false },
);

// Register listeners before the first connection.
socket.on("connect", () => {
  console.info("Socket.IO connected");
});

socket.on("connect_error", (error: Error) => {
  console.error("Socket.IO connection failed:", error.message);
});

socket.on("disconnect", (reason: string) => {
  console.info("Socket.IO disconnected:", reason);
});

export function connectSocket(accessToken: string): void {
  // Socket.IO sends this token in the authentication handshake.
  socket.auth = { token: accessToken };

  if (!socket.connected && !socket.active) {
    socket.connect();
  }
}

export function disconnectSocket(): void {
  socket.disconnect();
  socket.auth = {};
}
