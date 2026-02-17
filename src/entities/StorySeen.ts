import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  ManyToOne,
  Unique,
  Index,
  JoinColumn
} from "typeorm";
import { Story } from "./Story";
import { StudentProfile } from "./StudentProfile";

@Entity("story_seen")
@Unique(["storyId", "viewerProfileId"])
export class StorySeen {

  @PrimaryGeneratedColumn("uuid")
  id!: string;

  @Index()
  @Column({ type: 'varchar', length: 36 })
  storyId!: string;

  @ManyToOne(() => Story, { onDelete: "CASCADE" })
  @JoinColumn({ name: "storyId" })
  story!: Story;

  @Index()
  @Column({ type: 'varchar', length: 36 })
  viewerProfileId!: string;

  @ManyToOne(() => StudentProfile, { onDelete: "CASCADE" })
  @JoinColumn({ name: "viewerProfileId" })
  viewer!: StudentProfile;

  @Column({ type: 'datetime', precision: 6, default: () => 'CURRENT_TIMESTAMP(6)' })
  seenAt!: Date;
}
