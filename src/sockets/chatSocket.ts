import { Server, Socket } from "socket.io";
import logger from "../utils/logger";

interface JoinChatPayload {
  userId: string;
}

interface MessagePayload {
  senderId: string;
  receiverId: string;
  message: string;
}

const onlineUsers = new Map<string, string>();

export function chatSocket(io: Server) {
  logger.info("🔥 Socket.IO initialized");

  io.on("connection", (socket: Socket) => {
    console.log("🟢 User connected:", socket.id);

    socket.on("join", ({ userId }: JoinChatPayload) => {
      if (!userId) return;

      socket.join(userId);
      onlineUsers.set(userId, socket.id);

      console.log(`👤 User ${userId} ONLINE`);

      io.emit("user_online", { userId });

      socket.emit("online_users", Array.from(onlineUsers.keys()));
    });

    socket.on("send_message", (data: MessagePayload) => {
      io.to(data.receiverId).emit("receive_message", {
        ...data,
        timestamp: new Date(),
      });
    });

    socket.on("disconnect", () => {
      const userEntry = [...onlineUsers.entries()].find(
        ([_, socketId]) => socketId === socket.id
      );

      if (userEntry) {
        const [userId] = userEntry;
        onlineUsers.delete(userId);

        console.log(`🔴 User ${userId} OFFLINE`);

        io.emit("user_offline", { userId });
      }
    });
  });
}
