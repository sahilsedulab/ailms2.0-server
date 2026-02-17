import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  ManyToOne,
  JoinColumn,
} from "typeorm";
import { User } from "./User";

@Entity("chat_messages")
export class ChatMessage {
  @PrimaryGeneratedColumn("uuid")
  id!: string;

  @Column({ type: 'varchar', length: 36 })
  senderId!: string;

  // Store senderId (FK)
  @ManyToOne(() => User, { onDelete: "CASCADE" })
  @JoinColumn({ name: 'senderId' })
  sender!: User;

  @Column({ type: 'varchar', length: 36 })
  receiverId!: string;

  // Store receiverId (FK)
  @ManyToOne(() => User, { onDelete: "CASCADE" })
  @JoinColumn({ name: 'receiverId' })
  receiver!: User;

  @Column({ type: "text", nullable: true })
  message?: string;

  @Column({ type: 'varchar', length: 255, nullable: true })
  mediaUrl?: string;

  @Column({ type: 'enum', enum: ['image', 'video'], nullable: true })
  mediaType?: 'image' | 'video';

  @Column({ type: 'tinyint', default: 0 })
  isRead!: number;

  @Column({ type: 'datetime', precision: 6, default: () => 'CURRENT_TIMESTAMP(6)' })
  createdAt!: Date;

  @Column({ type: 'datetime', precision: 6, default: () => 'CURRENT_TIMESTAMP(6)', onUpdate: 'CURRENT_TIMESTAMP(6)' })
  updatedAt!: Date;
}
