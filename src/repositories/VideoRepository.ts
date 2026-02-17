import { Repository } from 'typeorm';
import AppDataSource from '../ormconfig';
import { Videos } from '../entities/Video';
import { Subject } from '../entities/Subject';

export class VideoRepository {
    private repository: Repository<Videos>;
    private subjectRepository: Repository<Subject>;

    constructor() {
        this.repository = AppDataSource.getRepository(Videos);
        this.subjectRepository = AppDataSource.getRepository(Subject);
    }

    async create(data: Partial<Videos>): Promise<Videos> {
        const video = this.repository.create(data);
        return await this.repository.save(video);
    }

    async findById(
        universityId: string,
        semester?: string,
        division?: string,
        year?: number,
        courseId?: string
    ): Promise<Videos[]> {
        const qb = this.repository.createQueryBuilder('video')
            .where('video.universityId = :universityId', { universityId });

        if (semester) {
            qb.andWhere('video.semester = :semester', { semester });
        }

        if (year) {
            qb.andWhere('video.year = :year', { year });
        }

        if (division) {
            // Use JSON_CONTAINS to check if division exists in division array
            qb.andWhere('JSON_CONTAINS(video.division, :division)', { 
                division: JSON.stringify(division) 
            });
        }

        if (courseId) {
            // First, get all subjects for this course
            const subjects = await this.subjectRepository.find({
                where: { courseId }
            });
            
            const subjectIds = subjects.map(s => s.id);
            
            if (subjectIds.length > 0) {
                // Filter videos by these subject IDs
                qb.andWhere('video.courseId IN (:...subjectIds)', { subjectIds });
            } else {
                // No subjects found for this course, return empty
                return [];
            }
        }

        return qb.getMany();
    }

}
