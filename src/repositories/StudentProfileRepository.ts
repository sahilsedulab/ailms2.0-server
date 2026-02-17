import { Repository } from 'typeorm';
import AppDataSource from '../ormconfig';
import { StudentProfile } from '../entities/StudentProfile';

export class StudentProfileRepository {
    public repository: Repository<StudentProfile>;

    constructor() {
        this.repository = AppDataSource.getRepository(StudentProfile);
    }

    async create(profileData: Partial<StudentProfile>): Promise<StudentProfile> {
        const profile = this.repository.create(profileData);
        return await this.repository.save(profile);
    }

    async findById(id: string): Promise<StudentProfile | null> {
        return await this.repository.findOne({ 
            where: { id },
            relations: ['user']
        });
    }

    async findByUserId(userId: string): Promise<StudentProfile | null> {
        return await this.repository.findOne({ 
            where: { userId },
            relations: ['user']
        });
    }

    async update(id: string, profileData: Partial<StudentProfile>): Promise<StudentProfile | null> {
        await this.repository.update(id, profileData);
        return await this.findById(id);
    }

    async delete(id: string): Promise<boolean> {
        const result = await this.repository.delete(id);
        return result.affected !== 0;
    }

    async findAll(filters?: any): Promise<StudentProfile[]> {
        return await this.repository.find({ 
            where: filters,
            relations: ['user']
        });
    }

    async findPublicProfiles(): Promise<StudentProfile[]> {
        return await this.repository.find({
            where: { isProfilePublic: 1 },
            relations: ['user']
        });
    }

    /**
     * Retrieves the followers for a specific student profile.
     * @param profileId The ID of the profile being followed.
     */
    async findFollowers(profileId: string): Promise<StudentProfile[]> {
        const profile = await this.repository
            .createQueryBuilder('profile')
            .leftJoinAndSelect('profile.followers', 'follow')
            .leftJoinAndSelect('follow.follower', 'followerProfile')
            .leftJoinAndSelect('followerProfile.user', 'followerUser')
            .where('profile.id = :profileId', { profileId })
            .getOne();
        
        if (!profile || !profile.followers) return [];

        // Map the results to return only the follower StudentProfile objects
        return profile.followers.map(follow => follow.follower);
    }

    /**
     * Retrieves the profiles a specific student profile is following.
     * @param profileId The ID of the profile who is following.
     */
    async findFollowing(profileId: string): Promise<StudentProfile[]> {
        const profile = await this.repository
            .createQueryBuilder('profile')
            .leftJoinAndSelect('profile.following', 'follow')
            .leftJoinAndSelect('follow.following', 'followingProfile')
            .leftJoinAndSelect('followingProfile.user', 'followingUser')
            .where('profile.id = :profileId', { profileId })
            .getOne();
        
        if (!profile || !profile.following) return [];

        // Map the results to return only the followed StudentProfile objects
        return profile.following.map(follow => follow.following);
    }
}
