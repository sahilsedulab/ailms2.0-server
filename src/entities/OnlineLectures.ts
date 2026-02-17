import {
    Entity,
    PrimaryColumn,
    Column,
    ManyToOne,
    JoinColumn,
    OneToMany,
} from 'typeorm';
import { User } from './User';
import { Lecture } from './Lecture';

@Entity('online_lectures')
export class OnlineLecture {
    @PrimaryColumn({ type: 'char', length: 36 })
    id!: string;

    @Column({ type: 'char', length: 36 })
    lectureId!: string;

    @Column({ type: 'boolean', default: false })
    expired!: boolean;

    // Foreign Key Relation to Lecture
    @ManyToOne(() => Lecture)
    @JoinColumn({ name: 'lectureId' })
    lecture!: Lecture;

    @Column({ type: 'timestamp', default: () => 'CURRENT_TIMESTAMP' })
    createdAt!: Date;
}