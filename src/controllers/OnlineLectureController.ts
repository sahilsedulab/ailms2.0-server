import { getUserFromToken } from "../middlewares/rbac";
import { Request, Response } from 'express';
import { UserRepository } from "../repositories/UserRepository";
import { LectureRepository } from "../repositories/LectureRepository";
import { getIO } from "../sockets/socket";
import { emitLectureCreated } from "../sockets/onlineLectureSocket";
import { param } from "../utils/param";

const userRepository = new UserRepository();
const lectureRepository = new LectureRepository();

export class OnlineLectureController {

    public async makeOnlineLecture(req: Request, res: Response): Promise<Response> {
        try {
            const { keycloakId } = getUserFromToken(req);

            if (!keycloakId) {
                return res.status(401).json({ message: 'Unauthorized' });
            }

            const user = await userRepository.findByKeycloakId(keycloakId);

            if (!user) {
                return res.status(404).json({ message: 'User not found' });
            }

            const { lectureId } = req.body;

            const lecture = await lectureRepository.findById(lectureId);

            if (!lecture) {
                return res.status(404).json({ message: 'Lecture not found' });
            }

            // 🔐 ROLE-BASED AUTHORIZATION

            // Faculty can only create online lecture for their own lecture
            if (user.role === 'faculty' && lecture.facultyId !== user.id) {
                return res.status(403).json({ message: 'Faculty not authorized for this lecture' });
            }

            // HOD can create lecture only for their department
            if (user.role === 'hod' && lecture.departmentId !== user.departmentId) {
                return res.status(403).json({ message: 'HOD not authorized for this department lecture' });
            }


            const createOnlineLecture = await lectureRepository.createOnlineLecture({ lectureId });

            // Emit socket event for online lecture creation
            try {
                const io = getIO();
                emitLectureCreated(io, createOnlineLecture.id, {
                    id: createOnlineLecture.id,
                    lectureId: createOnlineLecture.lectureId,
                    lecture: lecture,
                    expired: createOnlineLecture.expired,
                    createdAt: createOnlineLecture.createdAt
                });
            } catch (socketError) {
                console.error('Socket emission error:', socketError);
                // Continue even if socket fails
            }

            return res.status(201).json({
                message: 'Online lecture created successfully',
                data: createOnlineLecture,
            });

        } catch (error) {
            console.error('Create Online Lecture Error:', error);
            return res.status(500).json({
                message: 'Internal server error',
            });
        }
    }

    public async getOnlineLecturesForStudent(req: Request, res: Response): Promise<Response> {
        try {
            const { keycloakId } = getUserFromToken(req);

            if (!keycloakId) {
                return res.status(401).json({ message: 'Unauthorized' });
            }

            const user = await userRepository.findByKeycloakId(keycloakId);

            if (!user) {
                return res.status(404).json({ message: 'User not found' });
            }

            if (!user.year || !user.semester || !user.division || !user.departmentId) {
                return res.status(400).json({ message: 'Student academic information incomplete' });
            }

            const onlineLectures = await lectureRepository.findOnlineLecturesForStudent(
                user.year,
                user.semester,
                user.division,
                user.departmentId
            );

            return res.status(200).json({
                message: 'Online lectures fetched successfully',
                data: onlineLectures,
            });

        } catch (error) {
            console.error('Get Online Lectures Error:', error);
            return res.status(500).json({
                message: 'Internal server error',
            });
        }
    }

    public async joinOnlineLecture(req: Request, res: Response): Promise<Response> {
        try {
            const { keycloakId } = getUserFromToken(req);

            if (!keycloakId) {
                return res.status(401).json({ message: 'Unauthorized' });
            }

            const user = await userRepository.findByKeycloakId(keycloakId);

            if (!user) {
                return res.status(404).json({ message: 'User not found' });
            }

            const onlineLectureId = param(req.params.onlineLectureId);

            const onlineLecture = await lectureRepository.findOnlineLectureById(onlineLectureId);

            if (!onlineLecture) {
                return res.status(404).json({ message: 'Online lecture not found' });
            }

            if (onlineLecture.expired) {
                return res.status(400).json({ message: 'This online lecture has expired' });
            }

            // Return lecture details for student to join
            return res.status(200).json({
                message: 'Online lecture details fetched successfully',
                data: {
                    id: onlineLecture.id,
                    lectureId: onlineLecture.lectureId,
                    lecture: onlineLecture.lecture,
                    expired: onlineLecture.expired,
                    createdAt: onlineLecture.createdAt,
                    roomId: onlineLecture.id, // Room ID for socket connection
                },
            });

        } catch (error) {
            console.error('Join Online Lecture Error:', error);
            return res.status(500).json({
                message: 'Internal server error',
            });
        }
    }

    public async makeExpiredOnlineLecture(req: Request, res: Response): Promise<Response> {
        try {
            const { keycloakId } = getUserFromToken(req);

            if (!keycloakId) {
                return res.status(401).json({ message: 'Unauthorized' });
            }

            const user = await userRepository.findByKeycloakId(keycloakId);

            if (!user) {
                return res.status(404).json({ message: 'User not found' });
            }

            const onlineLectureId = param(req.params.onlineLectureId);

            const onlineLecture = await lectureRepository.findOnlineLectureById(onlineLectureId);

            if (!onlineLecture) {
                return res.status(404).json({ message: 'Online lecture not found' });
            }

            if (onlineLecture.expired) {
                return res.status(400).json({ message: 'Online lecture is already expired' });
            }

            const updatedOnlineLecture = await lectureRepository.updateOnlineLecture(onlineLectureId, { expired: true });

            return res.status(200).json({
                message: 'Online lecture expired successfully',
                data: updatedOnlineLecture
            });

        } catch (error) {
            console.error('Make Expired Online Lecture Error:', error);
            return res.status(500).json({
                message: 'Internal server error',
            });
        }
    }
}