import { Server, Socket } from "socket.io";

/**
 * Map testId → faculty socketId
 * One faculty per test (current design)
 */
const facultyByTest = new Map<string, string>();

/**
 * Map persistent studentId → current socketId
 * This allows students to reconnect with the same identity
 */
const studentSocketMap = new Map<string, string>();

/**
 * Map socketId → persistent studentId
 * For cleanup when socket disconnects
 */
const socketToStudentMap = new Map<string, string>();

interface StudentInfo {
    studentId: string;
    socketId: string;
}

export const onlineTestSocket = (io: Server) => {
    io.on("connection", (socket: Socket) => {
        console.log("🧪 Test socket connected:", socket.id);

        /* ===================== ROOM MANAGEMENT ===================== */
        socket.on("join-test-room", ({ testId, role }: { testId: string; role: string }) => {
            const room = `test_${testId}`;
            socket.join(room);

            // ✅ Register faculty socket
            if (role === "FACULTY") {
                facultyByTest.set(testId, socket.id);
                console.log("👨‍🏫 Faculty registered:", socket.id, "for test", testId);
            }

            console.log(`👤 Socket ${socket.id} joined ${room} as ${role}`);
        });

        socket.on("leave-test-room", ({ testId }: { testId: string }) => {
            const room = `test_${testId}`;
            socket.leave(room);

            // Cleanup if faculty leaves
            const facultySocketId = facultyByTest.get(testId);
            if (facultySocketId === socket.id) {
                facultyByTest.delete(testId);
                console.log("🧹 Faculty removed for test", testId);
            }

            console.log(`👤 Socket ${socket.id} left ${room}`);
        });

        /* ===================== STUDENT READY ===================== */
        socket.on("student-ready", ({ studentId, socketId, testId }: { studentId: string; socketId?: string; testId: string }) => {
            const facultySocketId = facultyByTest.get(testId);
            if (!facultySocketId) {
                console.log("❌ No faculty found for test:", testId);
                return;
            }

            // Use provided socketId or fall back to socket.id
            const actualSocketId = socketId || socket.id;

            console.log("🎓 Student ready:", studentId, "socket:", actualSocketId, "→ Faculty:", facultySocketId);

            // Update student socket mapping
            const previousSocketId = studentSocketMap.get(studentId);
            if (previousSocketId && previousSocketId !== actualSocketId) {
                console.log("🔄 Student reconnected with new socket:", studentId, "old:", previousSocketId, "new:", actualSocketId);
                // Clean up old mapping
                socketToStudentMap.delete(previousSocketId);
            }

            studentSocketMap.set(studentId, actualSocketId);
            socketToStudentMap.set(actualSocketId, studentId);

            // ✅ Send to faculty with persistent student ID
            io.to(facultySocketId).emit("student-ready", {
                studentId: studentId, // Persistent student ID
                socketId: actualSocketId, // Current socket ID
            });
        });

        /* ===================== WEBRTC SIGNALING ===================== */

        // 📤 Faculty → Student (OFFER)
        socket.on("webrtc-offer", ({ studentId, socketId, offer, testId }: { studentId: string; socketId?: string; offer: any; testId: string }) => {
            console.log("📤 Faculty sending offer to student:", studentId, "socket:", socketId, "for test:", testId);

            // Get current socket ID for the student
            const currentSocketId = socketId || studentSocketMap.get(studentId);
            if (!currentSocketId) {
                console.log("❌ No socket found for student:", studentId);
                return;
            }

            // Send offer directly to the student's current socket ID
            io.to(currentSocketId).emit("webrtc-offer", {
                studentId,
                offer,
            });
        });

        // 📥 Student → Faculty (ANSWER)
        socket.on("webrtc-answer", ({ studentId, socketId, testId, answer }: { studentId: string; socketId?: string; testId: string; answer: any }) => {
            const facultySocketId = facultyByTest.get(testId);
            if (!facultySocketId) {
                console.log("❌ Faculty not found for test:", testId);
                return;
            }

            // Update socket mapping if provided
            const actualSocketId = socketId || socket.id;
            if (studentId) {
                studentSocketMap.set(studentId, actualSocketId);
                socketToStudentMap.set(actualSocketId, studentId);
            }

            console.log("📥 Answer received from student:", studentId, "socket:", actualSocketId, "→ Faculty:", facultySocketId);

            io.to(facultySocketId).emit("webrtc-answer", {
                studentId: studentId,
                socketId: actualSocketId,
                answer,
            });
        });

        // ❄ ICE CANDIDATES (BOTH SIDES)
        socket.on("webrtc-ice-candidate", ({ targetSocketId, candidate, studentId, testId }: { targetSocketId?: string; candidate: any; studentId?: string; testId?: string }) => {
            if (!candidate) {
                console.log("❌ Empty ICE candidate received");
                return;
            }

            console.log("❄ ICE candidate routing:", {
                from: socket.id,
                targetSocketId,
                studentId,
                testId
            });

            // Handle faculty → student ICE candidates
            if (targetSocketId && targetSocketId !== "FACULTY") {
                console.log("❄ Faculty → Student ICE candidate to:", targetSocketId);
                io.to(targetSocketId).emit("webrtc-ice-candidate", {
                    candidate,
                    studentId, // Include student ID for filtering on student side
                });
                return;
            }

            // Handle student → faculty ICE candidates
            if (targetSocketId === "FACULTY" && testId) {
                const facultySocketId = facultyByTest.get(testId);
                if (!facultySocketId) {
                    console.log("❌ No faculty found for ICE candidate, test:", testId);
                    return;
                }

                // Use provided studentId or look it up from socket mapping
                const actualStudentId = studentId || socketToStudentMap.get(socket.id);
                if (!actualStudentId) {
                    console.log("❌ No student ID found for socket:", socket.id);
                    return;
                }

                console.log("❄ Student → Faculty ICE candidate from:", actualStudentId, "to:", facultySocketId);

                io.to(facultySocketId).emit("webrtc-ice-candidate", {
                    candidate,
                    studentId: actualStudentId,
                    testId,
                });
                return;
            }

            console.log("❌ Invalid ICE candidate routing parameters");
        });

        /* ===================== STUDENT LEAVING ===================== */
        socket.on("student-leaving", ({ studentId, testId }: { studentId: string; testId: string }) => {
            const facultySocketId = facultyByTest.get(testId);
            if (!facultySocketId) {
                console.log("❌ No faculty found for test:", testId);
                return;
            }

            console.log("👋 Student leaving:", studentId, "→ Faculty:", facultySocketId);

            // Notify faculty that student is leaving
            io.to(facultySocketId).emit("student-leaving", {
                studentId: studentId,
            });

            // Clean up student mappings
            const socketId = studentSocketMap.get(studentId);
            if (socketId) {
                studentSocketMap.delete(studentId);
                socketToStudentMap.delete(socketId);
                console.log("🧹 Cleaned up student mappings for:", studentId);
            }
        });

        /* ===================== FACULTY REQUESTS ===================== */
        socket.on("request-student-ready", ({ studentId, testId }: { studentId: string; testId: string }) => {
            console.log("📤 Faculty requesting student ready:", studentId, "for test:", testId);

            // Get current socket ID for the student
            const studentSocketId = studentSocketMap.get(studentId);
            if (!studentSocketId) {
                console.log("❌ No socket found for student:", studentId);
                return;
            }

            // Send request to the specific student
            io.to(studentSocketId).emit("request-student-ready", {
                studentId: studentId,
                testId: testId,
            });
        });

        /* ===================== AUDIO CONTROL ===================== */
        socket.on("mute-student-audio", ({ testId, studentId }: { testId: string; studentId: string }) => {
            console.log("🔇 Faculty muting student:", studentId, "for test:", testId);

            // Get current socket ID for the student
            const studentSocketId = studentSocketMap.get(studentId);
            if (!studentSocketId) {
                console.log("❌ No socket found for student:", studentId);
                return;
            }

            // Send mute command to the specific student
            io.to(studentSocketId).emit("mute-audio", {
                studentId: studentId,
            });

            // Notify faculty that mute was sent
            socket.emit("student-audio-muted", {
                studentId: studentId,
            });
        });

        socket.on("unmute-student-audio", ({ testId, studentId }: { testId: string; studentId: string }) => {
            console.log("🔊 Faculty unmuting student:", studentId, "for test:", testId);

            // Get current socket ID for the student
            const studentSocketId = studentSocketMap.get(studentId);
            if (!studentSocketId) {
                console.log("❌ No socket found for student:", studentId);
                return;
            }

            // Send unmute command to the specific student
            io.to(studentSocketId).emit("unmute-audio", {
                studentId: studentId,
            });

            // Notify faculty that unmute was sent
            socket.emit("student-audio-unmuted", {
                studentId: studentId,
            });
        });

        socket.on("sync-student-mute-state", ({ testId, studentId, isMuted }: { testId: string; studentId: string; isMuted: boolean }) => {
            console.log("🔄 Syncing mute state for student:", studentId, "isMuted:", isMuted);

            // Get current socket ID for the student
            const studentSocketId = studentSocketMap.get(studentId);
            if (!studentSocketId) {
                console.log("❌ No socket found for student:", studentId);
                return;
            }

            // Send appropriate command based on mute state
            if (isMuted) {
                console.log("🔇 Sending mute command to synced student:", studentId);
                io.to(studentSocketId).emit("mute-audio", {
                    studentId: studentId,
                });
            } else {
                console.log("🔊 Sending unmute command to synced student:", studentId);
                io.to(studentSocketId).emit("unmute-audio", {
                    studentId: studentId,
                });
            }
        });

        /* ===================== TESTING/DEBUG EVENTS ===================== */
        socket.on("faculty-test", ({ testId, facultyId }: { testId: string; facultyId: string }) => {
            console.log("🧪 Faculty test event received:", { testId, facultyId, socketId: socket.id });
            const isRegistered = facultyByTest.get(testId) === socket.id;
            socket.emit("faculty-test-response", {
                message: "Faculty test successful",
                isRegistered,
                registeredFaculty: facultyByTest.get(testId),
            });
        });

        socket.on("get-current-students", ({ testId }: { testId: string }) => {
            console.log("📋 Getting current students for test:", testId);
            const room = `test_${testId}`;
            const sockets = io.sockets.adapter.rooms.get(room);
            const students: StudentInfo[] = [];

            if (sockets) {
                sockets.forEach(socketId => {
                    // Don't include faculty in student list
                    if (facultyByTest.get(testId) !== socketId) {
                        // Try to get persistent student ID, fall back to socket ID
                        const persistentStudentId = socketToStudentMap.get(socketId);
                        if (persistentStudentId) {
                            students.push({
                                studentId: persistentStudentId,
                                socketId: socketId
                            });
                        } else {
                            // Fallback for students without persistent ID
                            students.push({
                                studentId: socketId,
                                socketId: socketId
                            });
                        }
                    }
                });
            }

            console.log("📋 Returning students:", students);
            socket.emit("current-students", { students });
        });

        /* ===================== DISCONNECT ===================== */
        socket.on("disconnect", () => {
            console.log("❌ Test socket disconnected:", socket.id);

            // Remove faculty if disconnected
            for (const [testId, facultySocketId] of facultyByTest.entries()) {
                if (facultySocketId === socket.id) {
                    facultyByTest.delete(testId);
                    console.log("🧹 Faculty cleaned up for test", testId);
                }
            }

            // Clean up student mappings
            const studentId = socketToStudentMap.get(socket.id);
            if (studentId) {
                console.log("🧹 Cleaning up student mapping:", studentId, "socket:", socket.id);
                // Don't remove from studentSocketMap immediately - student might reconnect
                // Only remove the reverse mapping
                socketToStudentMap.delete(socket.id);

                // Optional: Set a timeout to clean up studentSocketMap if student doesn't reconnect
                setTimeout(() => {
                    if (studentSocketMap.get(studentId) === socket.id) {
                        console.log("🧹 Student didn't reconnect, removing from map:", studentId);
                        studentSocketMap.delete(studentId);
                    }
                }, 30000); // 30 second grace period for reconnection
            }
        });
    });
};