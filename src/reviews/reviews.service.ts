import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { PerformanceReview } from './review.entity';
import { CreateReviewDto } from './dto/create-review.dto';
import { UpdateReviewDto } from './dto/update-review.dto';
import { Employee } from '../employees/employee.entity';
import { User } from '../users/user.entity';
import { Role } from '../common/enums/role.enum';
import * as nodemailer from 'nodemailer';

@Injectable()
export class ReviewsService {
  constructor(
    @InjectRepository(PerformanceReview) private repo: Repository<PerformanceReview>,
    @InjectRepository(Employee) private employees: Repository<Employee>,
    @InjectRepository(User) private users: Repository<User>,
  ) {}

  async create(dto: CreateReviewDto, reviewer: { id: number; role: Role }) {
    if (![Role.Manager, Role.Admin].includes(reviewer.role)) {
      throw new ForbiddenException('Only managers or admins can create reviews');
    }
    const employee = await this.employees.findOne({ where: { id: dto.employeeId } });
    if (!employee) throw new NotFoundException('Employee not found');
    const reviewerUser = await this.users.findOne({ where: { id: reviewer.id } });
    const review = this.repo.create({
      employee,
      reviewer: reviewerUser || null,
      rating: dto.rating,
      comments: dto.comments,
    });
    const saved = await this.repo.save(review);
    // Optional email notification
    if (process.env.MAIL_ENABLE === 'true') {
      try {
        const transporter = nodemailer.createTransport({
          host: process.env.MAIL_HOST,
          port: process.env.MAIL_PORT ? Number(process.env.MAIL_PORT) : 587,
          secure: false,
          auth: process.env.MAIL_USER && process.env.MAIL_PASS ? { user: process.env.MAIL_USER, pass: process.env.MAIL_PASS } : undefined,
        } as any);
        const to = [saved.employee?.email, reviewerUser?.email].filter(Boolean).join(',');
        if (to) {
          await transporter.sendMail({
            from: process.env.MAIL_FROM || 'no-reply@epms.local',
            to,
            subject: `New Performance Review - ${saved.employee.firstName} ${saved.employee.lastName}`,
            text: `Rating: ${saved.rating}\nComments: ${saved.comments || ''}`,
          });
        }
      } catch (e) {
        // Log only; do not fail API
        console.warn('Email send failed:', e?.message || e);
      }
    }
    return saved;
  }

  async findAll(
    query: { employeeId?: number; minRating?: number; page?: number; pageSize?: number },
    requester?: { id: number; role: Role; email?: string },
  ) {
    const qb = this.repo
      .createQueryBuilder('r')
      .leftJoinAndSelect('r.employee', 'employee')
      .leftJoinAndSelect('r.reviewer', 'reviewer');
    if (query.employeeId) qb.andWhere('employee.id = :eid', { eid: query.employeeId });
    if (query.minRating) qb.andWhere('r.rating >= :min', { min: query.minRating });
    // If requester is an Employee, restrict to their own reviews by employee email
    if (requester && requester.role === Role.Employee && requester.email) {
      qb.andWhere('employee.email = :em', { em: requester.email });
    }
    const page = query.page ?? 1;
    const pageSize = query.pageSize ?? 10;
    qb.skip((page - 1) * pageSize).take(pageSize).orderBy('r.createdAt', 'DESC');
    const [items, total] = await qb.getManyAndCount();
    return { items, total, page, pageSize };
  }

  async findOne(id: number) {
    const review = await this.repo.findOne({ where: { id }, relations: ['employee', 'reviewer'] });
    if (!review) throw new NotFoundException('Review not found');
    return review;
  }

  async update(id: number, dto: UpdateReviewDto, requester: { id: number; role: Role }) {
    const review = await this.findOne(id);
    if (requester.role === Role.Employee) throw new ForbiddenException('Not allowed');
    Object.assign(review, dto);
    if (dto.employeeId) {
      const employee = await this.employees.findOne({ where: { id: dto.employeeId } });
      if (!employee) throw new NotFoundException('Employee not found');
      review.employee = employee;
    }
    return this.repo.save(review);
  }

  async remove(id: number, requester: { role: Role }) {
    if (requester.role === Role.Employee) throw new ForbiddenException('Not allowed');
    const review = await this.findOne(id);
    await this.repo.remove(review);
    return { success: true };
  }
}
