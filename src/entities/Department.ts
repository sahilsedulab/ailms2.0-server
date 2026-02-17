import { Entity, PrimaryGeneratedColumn, Column, ManyToOne, OneToMany, JoinColumn } from 'typeorm';

@Entity('departments')
export class Department {
    @PrimaryGeneratedColumn('uuid')
    id!: string;

    @Column({ type: 'varchar', length: 255, unique: true })
    code!: string; // e.g., "DEPT001"

    @Column({ type: 'varchar', length: 255 })
    name!: string;

    @Column({ type: 'varchar', length: 255, nullable: true })
    description?: string;

    @Column({ type: 'varchar', length: 36, nullable: true })
    createdBy?: string; // User ID who created this department

    @Column({ type: 'tinyint', default: 1 })
    isActive!: number;

    // Foreign keys
    @Column({ type: 'varchar', length: 36 })
    universityId!: string;

    @Column({ type: 'varchar', length: 36 })
    collegeId!: string;

    // Relationships (using lazy loading to avoid circular dependencies)
    @ManyToOne(() => require('./College').College, (college: any) => college.departments)
    @JoinColumn({ name: 'collegeId' })
    college?: any;

    @OneToMany(() => require('./Subject').Subject, (subject: any) => subject.department)
    subjects?: any[];

    @OneToMany(() => require('./User').User, (user: any) => user.department)
    users?: any[];

    @OneToMany(() => require('./Video').Videos, (video: any) => video.department)
    videos?: any[];

    @Column({ type: 'timestamp', default: () => 'CURRENT_TIMESTAMP' })
    createdAt!: Date;

    @Column({ type: 'timestamp', default: () => 'CURRENT_TIMESTAMP', onUpdate: 'CURRENT_TIMESTAMP' })
    updatedAt!: Date;
}
