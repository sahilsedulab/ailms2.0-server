import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  ManyToOne,
  JoinColumn,
} from "typeorm";
import { User } from "./User";

@Entity("student_notes")
export class StudentNote {
  @PrimaryGeneratedColumn("uuid")
  id!: string;

  @Column({ name: "student_id" })
  studentId!: string;

  @ManyToOne(() => User, { onDelete: "CASCADE" })
  @JoinColumn({ name: "student_id" })
  student!: User;

  @Column({ name: "original_filename" })
  originalFilename!: string;

  @Column({ name: "file_path" })
  filePath!: string;

  @Column({ name: "file_size" })
  fileSize!: number;

  @Column({ name: "mime_type" })
  mimeType!: string;

  @Column({ type: "varchar", length: 64, nullable: true, name: "file_hash" })
  fileHash!: string | null;

  @Column({ type: "text", nullable: true, name: "extracted_text" })
  extractedText!: string | null;

  @Column({ type: "varchar", nullable: true })
  subject!: string | null;

  @Column({ default: false, name: "is_processed" })
  isProcessed!: boolean;

  @CreateDateColumn({ name: "created_at" })
  createdAt!: Date;

  @UpdateDateColumn({ name: "updated_at" })
  updatedAt!: Date;
}
