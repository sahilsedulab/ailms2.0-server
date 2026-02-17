import { Request, Response } from 'express';
import { LectureRepository } from '../repositories/LectureRepository';
import { UserRepository } from '../repositories/UserRepository';
import { getUserFromToken } from '../middlewares/rbac';
import logger from '../utils/logger';
import { param } from '../utils/param';

const lectureRepository = new LectureRepository();
const userRepository = new UserRepository();

export class LectureController {

    public async createLecture(req: Request, res: Response): Promise<Response> {
        try {
            const { keycloakId } = getUserFromToken(req);

            if (!keycloakId) {
                return res.status(401).json({ message: 'Unauthorized' });
            }

            const creator = await userRepository.findByKeycloakId(keycloakId);

            if (!creator) {
                return res.status(404).json({ message: 'User not found' });
            }

            // Extract lecture data from request body
            const {
                title,
                description,
                lectureDate,
                startTime,
                endTime,
                facultyId,
                subjectId,
                departmentId,
                semester,
                division,
                year,
                week_day,
                lectureType,
                notes,
                location
            } = req.body;

            // Validate required fields
            if (!title || !lectureDate || !startTime || !endTime || !facultyId || !subjectId || !departmentId || !semester || !division || !lectureType) {
                return res.status(400).json({
                    message: 'Missing required fields: title, lectureDate, startTime, endTime, facultyId, subjectId, departmentId, semester, division, lectureType'
                });
            }

            // Check for scheduling conflicts (faculty and time overlap)
            const conflicts = await lectureRepository.checkConflicts(
                lectureDate,
                departmentId,
                facultyId,
                year,
                week_day,
                semester,
                division,
                startTime,
                endTime
            );

            if (conflicts.length > 0) {
                return res.status(409).json({
                    message: 'Scheduling conflict detected',
                    conflicts: conflicts.map(conflict => ({
                        id: conflict.id,
                        title: conflict.title,
                        startTime: conflict.startTime,
                        endTime: conflict.endTime,
                        conflictType: 'faculty_time_overlap'
                    }))
                });
            }

            const lectureData = {
                title,
                description,
                lectureDate: new Date(lectureDate),
                startTime,
                endTime,
                facultyId,
                subjectId,
                departmentId,
                semester,
                division,
                year,
                week_day,
                lectureType,
                notes,
                location,
                createdBy: creator.id,
                universityId: creator.universityId!,
                collegeId: creator.collegeId!
            };

            const newLecture = await lectureRepository.create(lectureData);

            const createdLecture = await lectureRepository.findById(newLecture.id);

            logger.info('Lecture created successfully', {
                lectureId: createdLecture?.id,
                title: createdLecture?.title,
                creatorEmail: creator.email,
                facultyId,
                lectureDate,
                startTime,
                endTime
            });

            return res.status(201).json({
                message: 'Lecture created successfully',
                lecture: createdLecture
            });

        } catch (error) {
            logger.error('Error creating lecture:', error);
            return res.status(500).json({ message: 'Internal server error' });
        }
    }

    public async deleteLecture(req: Request, res: Response): Promise<Response> {
        try {
            const { keycloakId } = getUserFromToken(req);
            const lectureId = param(req.params.lectureId);

            if (!keycloakId) {
                return res.status(401).json({ message: 'Unauthorized' });
            }

            const user = await userRepository.findByKeycloakId(keycloakId);
            if (!user) {
                return res.status(404).json({ message: 'User not found' });
            }

            const lecture = await lectureRepository.findById(lectureId);

            if (!lecture) {
                return res.status(404).json({ message: 'Lecture not found' });
            }

            const canDelete = lecture.createdBy === user.id || user.role === 'hod';

            if (!canDelete) {
                return res.status(403).json({ message: 'Permission denied. Only the creator, HOD.' });
            }

            if (user.role === 'hod' && lecture.departmentId !== user.departmentId) {
                return res.status(403).json({
                    message: 'Permission denied. You can only delete lectures from your department.'
                });
            }

            // Delete the lecture
            await lectureRepository.delete(lectureId);

            logger.info('Lecture deleted successfully');

            return res.status(200).json({ message: 'Lecture deleted successfully' });

        } catch (error) {
            logger.error('Error deleting lecture:', error);
            return res.status(500).json({ message: 'Internal server error' });
        }
    }

    public async editLecture(req: Request, res: Response): Promise<Response> {
        try {
            const { keycloakId } = getUserFromToken(req);
            const lectureId = param(req.params.lectureId);

            if (!keycloakId) {
                return res.status(401).json({ message: 'Unauthorized' });
            }

            const user = await userRepository.findByKeycloakId(keycloakId);
            if (!user) {
                return res.status(404).json({ message: 'User not found' });
            }

            const existingLecture = await lectureRepository.findById(lectureId);
            if (!existingLecture) {
                return res.status(404).json({ message: 'Lecture not found' });
            }

            const canEdit = existingLecture.createdBy === user.id || user.role === 'hod';

            if (!canEdit) {
                return res.status(403).json({
                    message: 'Permission denied. Only the creator or HOD can edit lectures.'
                });
            }

            if (user.role === 'hod' && existingLecture.departmentId !== user.departmentId) {
                return res.status(403).json({
                    message: 'Permission denied. You can only edit lectures from your department.'
                });
            }

            const {
                title,
                description,
                lectureDate,
                startTime,
                endTime,
                facultyId,
                subjectId,
                departmentId,
                semester,
                division,
                year,
                week_day,
                lectureType,
                notes,
                location
            } = req.body;

            const updateData: any = {};

            if (title !== undefined) updateData.title = title;
            if (description !== undefined) updateData.description = description;
            if (lectureDate !== undefined) updateData.lectureDate = new Date(lectureDate);
            if (startTime !== undefined) updateData.startTime = startTime;
            if (endTime !== undefined) updateData.endTime = endTime;
            if (facultyId !== undefined) updateData.facultyId = facultyId;
            if (subjectId !== undefined) updateData.subjectId = subjectId;
            if (departmentId !== undefined) updateData.departmentId = departmentId;
            if (semester !== undefined) updateData.semester = semester;
            if (division !== undefined) updateData.division = division;
            if (year !== undefined) updateData.year = year;
            if (week_day !== undefined) updateData.week_day = week_day;
            if (lectureType !== undefined) updateData.lectureType = lectureType;
            if (notes !== undefined) updateData.notes = notes;
            if (location !== undefined) updateData.location = location;

            const checkConflicts =
                lectureDate !== undefined ||
                startTime !== undefined ||
                endTime !== undefined ||
                facultyId !== undefined ||
                departmentId !== undefined ||
                year !== undefined ||
                week_day !== undefined ||
                semester !== undefined ||
                location !== undefined ||
                division !== undefined;

            if (checkConflicts) {
                const conflictCheckData = {
                    lectureDate: updateData.lectureDate || existingLecture.lectureDate,
                    departmentId: updateData.departmentId || existingLecture.departmentId,
                    facultyId: updateData.facultyId || existingLecture.facultyId,
                    year: updateData.year || existingLecture.year,
                    week_day: updateData.week_day || existingLecture.week_day,
                    semester: updateData.semester || existingLecture.semester,
                    division: updateData.division || existingLecture.division,
                    startTime: updateData.startTime || existingLecture.startTime,
                    location: updateData.location || existingLecture.location,
                    endTime: updateData.endTime || existingLecture.endTime
                };

                const conflicts = await lectureRepository.checkConflicts(
                    conflictCheckData.lectureDate,
                    conflictCheckData.departmentId,
                     conflictCheckData.location,
                    conflictCheckData.facultyId,
                    conflictCheckData.year,
                    conflictCheckData.week_day,
                    conflictCheckData.semester,
                    conflictCheckData.division,
                    conflictCheckData.startTime,
                    conflictCheckData.endTime,
                   
                    lectureId // Exclude current lecture from conflict check
                );

                if (conflicts.length > 0) {
                    return res.status(409).json({
                        message: 'Scheduling conflict detected',
                        conflicts: conflicts.map(conflict => ({
                            id: conflict.id,
                            title: conflict.title,
                            startTime: conflict.startTime,
                            endTime: conflict.endTime,
                            conflictType: 'faculty_time_overlap'
                        }))
                    });
                }
            }

            // Update the lecture
            const updatedLecture = await lectureRepository.update(lectureId, updateData);

            logger.info('Lecture updated successfully', {
                lectureId: updatedLecture?.id,
                title: updatedLecture?.title,
                updatedBy: user.email,
                updatedFields: Object.keys(updateData)
            });

            return res.status(200).json({
                message: 'Lecture updated successfully',
                lecture: updatedLecture
            });

        } catch (error) {
            logger.error('Error updating lecture:', error);
            return res.status(500).json({ message: 'Internal server error' });
        }
    }

    public async getLecturesForHod(req: Request, res: Response): Promise<Response> {
        try {
            const { keycloakId } = getUserFromToken(req);

            if (!keycloakId) {
                return res.status(401).json({ message: 'Unauthorized' });
            }

            const hod = await userRepository.findByKeycloakId(keycloakId);

            if (!hod) {
                return res.status(404).json({ message: 'User not found' });
            }

            if (hod.role !== 'hod') {
                return res.status(403).json({ message: 'Access denied. Only HODs can access this endpoint.' });
            }

            const { year, semester, division, week_day } = req.query;

            if (!hod.id) {
                return res.status(404).json({ message: 'Hod id not found' });
            }
            if (!year) {
                return res.status(404).json({ message: 'Year not found' });
            }
            if (!semester) {
                return res.status(404).json({ message: 'semester not found' });
            }
            if (!division) {
                return res.status(404).json({ message: 'Division not found' });
            }
            if (!week_day) {
                return res.status(404).json({ message: 'Week day not found' });
            }

            const lectures = await lectureRepository.findLecturesForHod(
                hod.id as string,
                year ? parseInt(year as string) : undefined,
                semester as string,
                division as string,
                week_day as string
            );

            return res.status(200).json({ message: 'Lectures fetched successfully', data: lectures });

        } catch (error) {
            logger.error('Error fetching lectures for HOD:', error);
            return res.status(500).json({ message: 'Internal server error' });
        }
    }

    public async getLecturesForFaculty(req: Request, res: Response): Promise<Response> {
        const { keycloakId } = getUserFromToken(req);

        if (!keycloakId) {
            return res.status(401).json({ message: 'Unauthorized' });
        }

        const faculty = await userRepository.findByKeycloakId(keycloakId);
        
        if (!faculty) {
            return res.status(404).json({ message: 'User not found' });
        }

       
       if (faculty.role !== 'faculty' && faculty.role !== 'hod'){
            return res.status(403).json({ message: 'Access denied. Only faculty can access this endpoint.' });
        }

        const lectures = await lectureRepository.findLecturesForFaculty(faculty.id);

        if (!lectures) {
            return res.status(404).json({ message: 'Lectures not found' });
        }

        return res.status(200).json({ message: 'Lectures fetched successfully', data: lectures });

    }

    public async getLecturesForStudent(req: Request, res: Response): Promise<Response> {
        const { keycloakId } = getUserFromToken(req);

        if (!keycloakId) {
            return res.status(401).json({ message: 'Unauthorized' });
        }

        const student = await userRepository.findByKeycloakId(keycloakId);

        if (!student) {
            return res.status(404).json({ message: 'Student not found' });
        }

        if (student.role !== 'student') {
            return res.status(403).json({ message: 'Access denied. Only student can access this endpoint.' });
        }

        const user = await userRepository.findById(student.id);

        if (!user) {
            return res.status(404).json({ message: 'User not found' });
        }
        if (user.year == null) {
            return res.status(404).json({ message: 'Student year not found' });
        }
        if (user.semester == null) {
            return res.status(404).json({ message: 'Student semester not found' });
        }
        if (user.division == null) {
            return res.status(404).json({ message: 'Student divison not found' });
        }

        const lectures = await lectureRepository.findLecturesForStudent( 
            user.year, 
            user.semester, 
            user.division, 
            user.departmentId,
            undefined,
            user.courseId // Pass the student's enrolled course ID
        );

        if (!lectures) {
            return res.status(404).json({ message: 'Lectures not found' });
        }
        
        return res.status(200).json({ message: 'Lectures fetched successfully', data: lectures });

    }
}
