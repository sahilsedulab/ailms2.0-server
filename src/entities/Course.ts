import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  ManyToOne,
  JoinColumn,
  Index,
  OneToMany
} from "typeorm";
import { Department } from "./Department";

@Entity("courses")
export class Course {

  @PrimaryGeneratedColumn("uuid")
  id!: string;

  @Column({ type: 'varchar', length: 255, unique: true })
  code!: string; // e.g., "CS101"

  @Column({ type: 'varchar', length: 255 })
  name!: string;

  @Column({ type: 'text', nullable: true })
  description?: string;

  @Column({ type: 'int', nullable: true })
  credits?: number;

  @Column({ type: 'varchar', length: 255, nullable: true })
  duration?: string; // e.g., "1 semester", "2 years"

  @Column({ type: 'varchar', length: 500, nullable: true })
  syllabusPdfPath?: string; // Path to uploaded PDF file

  // Who created this course (HOD)
  @Index()
  @Column({ type: 'varchar', length: 36 })
  createdById!: string;

  @Column({
    type: "enum",
    enum: ["hod", "college_admin", "university_admin", "super_admin"],
    default: "hod",
  })
  createdByRole!: "hod" | "college_admin" | "university_admin" | "super_admin";

  // Department Foreign Key
  @Index()
  @Column({ type: 'varchar', length: 36 })
  departmentId!: string;

  @ManyToOne(() => Department, { onDelete: "CASCADE" })
  @JoinColumn({ name: "departmentId" })
  department!: Department;

  @OneToMany(() => require('./Subject').Subject, (subject: any) => subject.course)
  subjects?: any[];

  // Organization hierarchy for filtering
  @Column({ type: 'varchar', length: 36 })
  universityId!: string;

  @Column({ type: 'varchar', length: 36 })
  collegeId!: string;

  @Column({ type: 'tinyint', default: 1 })
  isActive!: number;

  @Column({ type: 'datetime', precision: 6, default: () => 'CURRENT_TIMESTAMP(6)' })
  createdAt!: Date;

  @Column({ type: 'datetime', precision: 6, default: () => 'CURRENT_TIMESTAMP(6)', onUpdate: 'CURRENT_TIMESTAMP(6)' })
  updatedAt!: Date;
}
