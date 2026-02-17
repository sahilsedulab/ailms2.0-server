import { Server } from "socket.io";

interface RoomData {
  participants: Map<string, { role: string; socketId: string }>;
  offers: Map<string, { offer: any; from: string }>; // target -> offer
  answers: Map<string, { answer: any; from: string }>; // target -> answer
}

const vivaRooms: { [roomId: string]: RoomData } = {};

export const vivaSocket = (io: Server) => {
  io.on("connection", (socket) => {
    socket.on("join-room", ({ roomId, role }) => {
      console.log(`🚪 User ${socket.id} joining room ${roomId} as ${role}`);
      socket.join(roomId);
      
      if (!vivaRooms[roomId]) {
        vivaRooms[roomId] = { 
          participants: new Map(),
          offers: new Map(),
          answers: new Map()
        };
      }
      
      const room = vivaRooms[roomId];
      room.participants.set(socket.id, { role, socketId: socket.id });
      
      // Get list of existing participants
      const existingParticipants = Array.from(room.participants.values())
        .filter(p => p.socketId !== socket.id)
        .map(p => ({ socketId: p.socketId, role: p.role }));
      
      // Send existing participants to the new joiner
      socket.emit("existing-participants", { participants: existingParticipants });
      
      // Send any pending offers/answers for this socket
      if (role === "student" && room.offers.has(socket.id)) {
        const offerData = room.offers.get(socket.id)!;
        console.log(`📤 Sending pending offer to student ${socket.id}`);
        socket.emit("offer", {
          from: offerData.from,
          offer: offerData.offer
        });
      }
      
      if (role === "faculty" && room.answers.has(socket.id)) {
        const answerData = room.answers.get(socket.id)!;
        console.log(`📤 Sending pending answer to faculty ${socket.id}`);
        socket.emit("answer", {
          from: answerData.from,
          answer: answerData.answer
        });
      }
      
      // Notify other users in the room that someone joined
      socket.to(roomId).emit("user-joined", { socketId: socket.id, role });
    });

    socket.on("offer", ({ roomId, target, offer }) => {
      console.log(`📤 Offer from ${socket.id} to ${target} in room ${roomId}`);
      
      if (!roomId || !target || !offer) {
        console.error("❌ Invalid offer data:", { roomId, target, offer });
        socket.emit("error", { message: "Invalid offer data" });
        return;
      }
      
      const room = vivaRooms[roomId];
      if (!room) {
        console.error(`❌ Room ${roomId} not found`);
        socket.emit("error", { message: "Room not found" });
        return;
      }
      
      // Store the offer in case target hasn't joined yet
      room.offers.set(target, { offer, from: socket.id });
      
      // Send to target if they're in the room
      io.to(target).emit("offer", {
        from: socket.id,
        offer
      });
    });

    socket.on("answer", ({ roomId, target, answer }) => {
      console.log(`📥 Answer from ${socket.id} to ${target} in room ${roomId}`);
      
      if (!roomId || !target || !answer) {
        console.error("❌ Invalid answer data:", { roomId, target, answer });
        socket.emit("error", { message: "Invalid answer data" });
        return;
      }
      
      const room = vivaRooms[roomId];
      if (!room) {
        console.error(`❌ Room ${roomId} not found`);
        socket.emit("error", { message: "Room not found" });
        return;
      }
      
      // Store the answer in case target hasn't joined yet
      room.answers.set(target, { answer, from: socket.id });
      
      // Send to target if they're in the room
      io.to(target).emit("answer", {
        from: socket.id,
        answer
      });
    });

    socket.on("ice-candidate", ({ roomId, target, candidate }) => {
      console.log(`❄ ICE candidate from ${socket.id} to ${target}`);
      // Send ICE candidate directly to target
      io.to(target).emit("ice-candidate", {
        from: socket.id,
        candidate
      });
    });

    socket.on("end-viva", ({ roomId }) => {
      console.log(`🛑 Ending viva in room ${roomId}`);
      io.to(roomId).emit("viva-ended");
      delete vivaRooms[roomId];
    });

    socket.on("disconnect", () => {
      console.log(`🔌 Socket ${socket.id} disconnected`);
      // Clean up room data
      for (const roomId in vivaRooms) {
        const room = vivaRooms[roomId];
        if (room.participants.has(socket.id)) {
          room.participants.delete(socket.id);
          
          // Clean up offers/answers involving this socket
          for (const [target, offerData] of room.offers.entries()) {
            if (offerData.from === socket.id || target === socket.id) {
              room.offers.delete(target);
            }
          }
          for (const [target, answerData] of room.answers.entries()) {
            if (answerData.from === socket.id || target === socket.id) {
              room.answers.delete(target);
            }
          }
          
          // Notify others
          io.to(roomId).emit("user-left", { socketId: socket.id });
          
          // Clean up empty rooms
          if (room.participants.size === 0) {
            delete vivaRooms[roomId];
          }
        }
      }
    });
  });
};
