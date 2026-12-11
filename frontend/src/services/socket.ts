import { io } from "socket.io-client";

// A single Socket.IO connection shared by the authenticated application.
export const socket = io({ autoConnect: false });

export function connectSocket(accessToken: string): void {
  // Keep credentials fresh for future handshakes and automatic reconnection.
  socket.auth = { token: accessToken };
  if (!socket.connected && !socket.active) {
    socket.connect();
  }
}

export function disconnectSocket(): void {
  socket.disconnect();
  socket.auth = {};
}
