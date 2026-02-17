import { Server, Socket } from "socket.io";

interface Participant {
  socketId: string;
  userId: string;
  userName: string;
  role: string;
}

interface LectureRoom {
  participants: Map<string, Participant>;
  offers: Map<string, { from: string; offer: any }>; // target -> offer data
  answers: Map<string, { from: string; answer: any }>; // target -> answer data
}

const lectureRooms: { [lectureId: string]: LectureRoom } = {};

export const initOnlineLectureSocket = (io: Server) => {
  io.on("connection", (socket: Socket) => {
    console.log("🟢 Online Lecture Socket connected:", socket.id);

    socket.on("join-lecture", ({ lectureId, userId, userName, role }) => {
      console.log(`🚪 User ${socket.id} joining lecture ${lectureId} as ${role}`);
      socket.join(lectureId);

      if (!lectureRooms[lectureId]) {
        lectureRooms[lectureId] = {
          participants: new Map(),
          offers: new Map(),
          answers: new Map(),
        };
      }

      const room = lectureRooms[lectureId];
      room.participants.set(socket.id, {
        socketId: socket.id,
        userId,
        userName,
        role,
      });

      const existingParticipants = Array.from(room.participants.values())
        .filter((p) => p.socketId !== socket.id)
        .map((p) => ({
          id: p.socketId,
          name: p.userName,
          role: p.role,
        }));

      // Send existing participants to the new joiner
      socket.emit("existing-participants", {
        participants: existingParticipants,
      });

      // Check if there are pending offers/answers for this socket
      // If student joins and there's a pending offer from faculty
      if (role === "student") {
        for (const [targetId, offerData] of room.offers.entries()) {
          if (targetId === socket.id) {
            console.log(`📤 Sending pending offer to student ${socket.id}`);
            socket.emit("offer", {
              socketId: offerData.from,
              offer: offerData.offer,
            });
          }
        }
      }

      // If faculty joins and there's a pending answer from student
      if (role === "faculty") {
        for (const [targetId, answerData] of room.answers.entries()) {
          if (targetId === socket.id) {
            console.log(`📤 Sending pending answer to faculty ${socket.id}`);
            socket.emit("answer", {
              socketId: answerData.from,
              answer: answerData.answer,
            });
          }
        }
      }

      // Notify others that someone joined
      socket.to(lectureId).emit("user-joined-lecture", {
        socketId: socket.id,
        userId,
        userName,
        role,
      });
    });

    socket.on("offer", ({ target, offer, lectureId }) => {
      console.log(`📤 Offer from ${socket.id} to ${target} in lecture ${lectureId}`);
      
      if (!lectureId || !target || !offer) {
        console.error("❌ Invalid offer data:", { lectureId, target, offer });
        socket.emit("error", { message: "Invalid offer data" });
        return;
      }
      
      const room = lectureRooms[lectureId];
      if (!room) {
        console.error(`❌ Lecture ${lectureId} not found`);
        socket.emit("error", { message: "Lecture not found" });
        return;
      }
      
      // Store the offer in case target hasn't joined yet
      room.offers.set(target, { from: socket.id, offer });
      
      // Send to target if they're in the room
      io.to(target).emit("offer", {
        socketId: socket.id,
        offer,
      });
    });

    socket.on("answer", ({ target, answer, lectureId }) => {
      console.log(`📥 Answer from ${socket.id} to ${target} in lecture ${lectureId}`);
      
      if (!lectureId || !target || !answer) {
        console.error("❌ Invalid answer data:", { lectureId, target, answer });
        socket.emit("error", { message: "Invalid answer data" });
        return;
      }
      
      const room = lectureRooms[lectureId];
      if (!room) {
        console.error(`❌ Lecture ${lectureId} not found`);
        socket.emit("error", { message: "Lecture not found" });
        return;
      }
      
      // Store the answer in case target hasn't joined yet
      room.answers.set(target, { from: socket.id, answer });
      
      // Send to target if they're in the room
      io.to(target).emit("answer", {
        socketId: socket.id,
        answer,
      });
    });

    socket.on("ice-candidate", ({ target, candidate, lectureId }) => {
      console.log(`❄ ICE candidate from ${socket.id} to ${target}`);
      
      if (!target || !candidate || !lectureId) {
        console.error("❌ Invalid ICE candidate data");
        return;
      }
      
      // Send ICE candidates directly to target
      io.to(target).emit("ice-candidate", {
        socketId: socket.id,
        candidate,
      });
    });

    socket.on("end-lecture", ({ lectureId }) => {
      console.log("🛑 Lecture ended:", lectureId);
      io.to(lectureId).emit("lecture-ended");
      delete lectureRooms[lectureId];
    });

    socket.on("disconnect", () => {
      console.log("🔴 Socket disconnected:", socket.id);
      for (const lectureId in lectureRooms) {
        const room = lectureRooms[lectureId];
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
          io.to(lectureId).emit("user-left-lecture", {
            socketId: socket.id,
          });
          
          // Clean up empty rooms
          if (room.participants.size === 0) {
            delete lectureRooms[lectureId];
          }
        }
      }
    });
  });
};

/* ---- Helpers used by controller ---- */

export const emitLectureCreated = (
  io: Server,
  lectureId: string,
  lectureData: any
) => {
  io.emit("online-lecture-created", {
    lectureId,
    lectureData,
    timestamp: new Date(),
  });
};

export const emitLectureExpired = (io: Server, lectureId: string) => {
  io.to(lectureId).emit("lecture-expired", {
    lectureId,
    timestamp: new Date(),
  });
};
