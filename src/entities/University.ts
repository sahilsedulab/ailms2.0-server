import { Entity, PrimaryGeneratedColumn, Column, OneToMany } from 'typeorm';

@Entity('universities')
export class University {
    @PrimaryGeneratedColumn('uuid')
    id!: string;

    @Column({ type: 'varchar', length: 255, unique: true, nullable: true })
    code?: string; // e.g., "UNI001" - Optional

    @Column({ type: 'varchar', length: 255 })
    name!: string;

    @Column({ type: 'varchar', length: 255, nullable: true })
    address?: string;

    @Column({ type: 'varchar', length: 255, nullable: true })
    contactEmail?: string;

    @Column({ type: 'varchar', length: 255, nullable: true })
    contactPhone?: string;

    @Column({ type: 'varchar', length: 500, nullable: true })
    logoUrl?: string; // URL to university logo image

    @Column({ type: 'varchar', length: 36, nullable: true })
    createdBy?: string; // User ID who created this university

    @Column({ type: 'tinyint', default: 1 })
    isActive!: number;

    // Relationships (using lazy loading to avoid circular dependencies)
    @OneToMany(() => require('./College').College, (college: any) => college.university)
    colleges?: any[];

    @OneToMany(() => require('./User').User, (user: any) => user.university)
    users?: any[];

    @OneToMany(() => require('./Video').Videos, (video: any) => video.university)
    videos?: any[];

    @Column({ type: 'timestamp', default: () => 'CURRENT_TIMESTAMP' })
    createdAt!: Date;

    @Column({ type: 'timestamp', default: () => 'CURRENT_TIMESTAMP', onUpdate: 'CURRENT_TIMESTAMP' })
    updatedAt!: Date;
}
