import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  ManyToOne,
  Index,
  JoinColumn,
  OneToMany
} from "typeorm";
import { StudentProfile } from "./StudentProfile";
import { Like } from "./Like";

@Entity("stories")
export class Story {

  @PrimaryGeneratedColumn("uuid")
  id!: string;

  // ✅ FK column (recommended for direct queries)
  @Column({ type: 'varchar', length: 36 })
  studentProfileId!: string;

  @ManyToOne(() => StudentProfile, profile => profile.stories, { onDelete: 'CASCADE' })
  @JoinColumn({ name: "studentProfileId" })
  studentProfile!: StudentProfile;

  @Column({ type: "varchar", length: 255 })
  mediaUrl!: string;

  @Column({
    type: "enum",
    enum: ["image", "video"]
  })
  mediaType!: "image" | "video";

  @Index()
  @Column({ type: "datetime" })
  expiresAt!: Date;

  @Column({ type: 'int', default: 0 })
  likesCount!: number;

  @OneToMany(() => Like, like => like.story)
  likes!: Like[];

  @Column({ type: 'datetime', precision: 6, default: () => 'CURRENT_TIMESTAMP(6)' })
  createdAt!: Date;
}
