import { Server } from "socket.io";

let io: Server | null = null;

export const initSocket = (ioInstance: Server) => {
  io = ioInstance;
  console.log("✅ Global Socket.IO initialized");
};

export const getIO = (): Server => {
  if (!io) {
    throw new Error("❌ Socket.io not initialized");
  }
  return io;
};
