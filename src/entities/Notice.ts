import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  ManyToOne,
  JoinColumn,
  Index
} from "typeorm";
import { Department } from "./Department";
import { University } from "./University";
import { College } from "./College";

export enum NoticeAudience {
  STUDENT = "student",
  PARENT = "parent",
  BOTH = "both",
  EVERYMONE = "everyone",
}

@Entity("notices")
export class Notice {

  @PrimaryGeneratedColumn("uuid")
  id!: string;

  // 🔹 Basic notice info
  @Column({ length: 255 })
  title!: string;

  @Column({ type: "text" })
  message!: string;

  // 🔹 Kisne banaya (HOD / Admin)
  @Index()
  @Column({ type: 'varchar', length: 36 })
  createdById!: string;

  @Column({
    type: "enum",
    enum: ["hod", "college_admin", "university_admin", "super_admin"],
    default: "hod",
  })
  createdByRole!: "hod" | "college_admin" | "university_admin" | "super_admin";

  // 🔹 Target audience
  @Index()
  @Column({
    type: "enum",
    enum: NoticeAudience,
  })
  targetAudience!: NoticeAudience;

  // 🔹 Department Foreign Key
  @Index()
  @Column({ type: 'varchar', length: 36 })
  departmentId!: string;

  @ManyToOne(() => Department, { onDelete: "CASCADE" })
  @JoinColumn({ name: "departmentId" })
  department!: Department;

  // 🔹 University Foreign Key
  @Index()
  @Column({ type: 'varchar', length: 36, nullable: true })
  universityId?: string;

  @ManyToOne(() => University, { onDelete: "CASCADE" })
  @JoinColumn({ name: "universityId" })
  university?: University;

  // 🔹 College Foreign Key
  @Index()
  @Column({ type: 'varchar', length: 36, nullable: true })
  collegeId?: string;

  @ManyToOne(() => College, { onDelete: "CASCADE" })
  @JoinColumn({ name: "collegeId" })
  college?: College;

  // 🔹 Course Foreign Key (Optional - notice can be for specific course)
  @Index()
  @Column({ type: 'varchar', length: 36, nullable: true })
  courseId?: string;

  // 🔹 Visibility control
  @Column({ type: 'tinyint', default: 1 })
  isActive!: number;

  @Column({ type: "datetime", nullable: true })
  publishAt!: Date | null;

  @Column({ type: "datetime", nullable: true })
  expireAt!: Date | null;

  @Column({ type: 'datetime', precision: 6, default: () => 'CURRENT_TIMESTAMP(6)' })
  createdAt!: Date;

  @Column({ type: 'datetime', precision: 6, default: () => 'CURRENT_TIMESTAMP(6)', onUpdate: 'CURRENT_TIMESTAMP(6)' })
  updatedAt!: Date;
}
