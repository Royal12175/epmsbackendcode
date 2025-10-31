import { Column, CreateDateColumn, Entity, ManyToOne, PrimaryGeneratedColumn } from 'typeorm';
import { Employee } from '../employees/employee.entity';
import { User } from '../users/user.entity';

@Entity()
export class PerformanceReview {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ type: 'int' })
  rating: number; // 1-5

  @Column({ type: 'text', nullable: true })
  comments?: string;

  @ManyToOne(() => Employee, (e) => e.reviews, { onDelete: 'CASCADE' })
  employee: Employee;

  @ManyToOne(() => User, (u) => u.reviewsAuthored, { eager: true, onDelete: 'SET NULL', nullable: true })
  reviewer?: User | null;

  @CreateDateColumn()
  createdAt: Date;
}
