import {
  Column,
  CreateDateColumn,
  Entity,
  ManyToOne,
  OneToMany,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { PerformanceReview } from '../reviews/review.entity';
import { User } from '../users/user.entity';

@Entity()
export class Employee {
  @PrimaryGeneratedColumn()
  id: number;

  @Column()
  firstName: string;

  @Column()
  lastName: string;

  @Column({ nullable: true })
  email?: string;

  @Column()
  department: string;

  @Column()
  title: string;

  @ManyToOne(() => User, { nullable: true })
  manager?: User;

  @OneToMany(() => PerformanceReview, (r) => r.employee)
  reviews: PerformanceReview[];

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}
