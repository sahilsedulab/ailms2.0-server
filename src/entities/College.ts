import { Entity, PrimaryGeneratedColumn, Column, ManyToOne, OneToMany, JoinColumn } from 'typeorm';

@Entity('colleges')
export class College {
    @PrimaryGeneratedColumn('uuid')
    id!: string;

    @Column({ type: 'varchar', length: 255, unique: true })
    code!: string; // e.g., "COL001"

    @Column({ type: 'varchar', length: 255 })
    name!: string;

    @Column({ type: 'varchar', length: 255, nullable: true })
    address?: string;

    @Column({ type: 'varchar', length: 255, nullable: true })
    contactEmail?: string;

    @Column({ type: 'varchar', length: 255, nullable: true })
    contactPhone?: string;

    @Column({ type: 'varchar', length: 500, nullable: true })
    logoUrl?: string; // URL to college logo image

    @Column({ type: 'varchar', length: 36, nullable: true })
    createdBy?: string; // User ID who created this college

    @Column({ type: 'tinyint', default: 1 })
    isActive!: number;

    // Foreign key
    @Column({ type: 'varchar', length: 36 })
    universityId!: string;

    // Relationships (using lazy loading to avoid circular dependencies)
    @ManyToOne(() => require('./University').University, (university: any) => university.colleges)
    @JoinColumn({ name: 'universityId' })
    university?: any;

    @OneToMany(() => require('./Department').Department, (department: any) => department.college)
    departments?: any[];

    @OneToMany(() => require('./User').User, (user: any) => user.college)
    users?: any[];

    @Column({ type: 'timestamp', default: () => 'CURRENT_TIMESTAMP' })
    createdAt!: Date;

    @Column({ type: 'timestamp', default: () => 'CURRENT_TIMESTAMP', onUpdate: 'CURRENT_TIMESTAMP' })
    updatedAt!: Date;
}
