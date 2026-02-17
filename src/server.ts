import app from "./app";
import logger from "./utils/logger";
import http from "http";
import { Server } from "socket.io";
import { initSocket } from "./sockets/socket";
import { chatSocket } from "./sockets/chatSocket";
import { startActivityCleanupJob } from './jobs/activityCleanup.job';
import { storyCleanupJob } from "./jobs/storyCleanup.job";
import { noticeExpiryCron } from "./jobs/noticeExpiry.job";
import { youtubeCleanupJob } from "./jobs/videoCleanup.job";
import { vivaRoomsCleanupJob } from "./jobs/vivaRoomsCleanup.job";
import studentNotesCleanupJob from "./jobs/studentNotesCleanup.job";
import { vivaSocket } from './sockets/vivaSocket';
import { onlineTestSocket } from "./sockets/testSocket";
import { initOnlineLectureSocket } from "./sockets/onlineLectureSocket";
import { tournamentLifecycleJob } from "./jobs/tournamentLifecycle.job";

const PORT = process.env.PORT || 3000;

// ✅ Express ko HTTP server me wrap
const server = http.createServer(app);

// ✅ Socket.IO attach to SAME server
const io = new Server(server, {
  cors: {
    origin: ["http://localhost:3000", "http://localhost:5019"],
    credentials: true,
  },
});


// ✅ init order (important)
initSocket(io);
chatSocket(io);
onlineTestSocket(io);
vivaSocket(io);
initOnlineLectureSocket(io);

// ✅ ONLY THIS — single server start
server.listen(PORT, () => {
  logger.info(`✅ Server + Socket.IO running on port ${PORT}`);
  logger.info(`Keycloak Console: http://localhost:8082`);
  logger.info(`Environment: ${process.env.NODE_ENV || "development"}`);
  logger.info(`Log Level: ${process.env.LOG_LEVEL || "info"}`);

  // Start activity cleanup cron job
  startActivityCleanupJob();
  // Start story cleanup cron job
  storyCleanupJob();
  // Start notice cleanup cron job
  noticeExpiryCron();
  youtubeCleanupJob();
  vivaRoomsCleanupJob();
  // Start student notes cleanup cron job
  studentNotesCleanupJob.start();
  tournamentLifecycleJob();
});
