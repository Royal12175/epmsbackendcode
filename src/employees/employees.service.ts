import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Employee } from './employee.entity';
import { CreateEmployeeDto } from './dto/create-employee.dto';
import { UpdateEmployeeDto } from './dto/update-employee.dto';
import { User } from '../users/user.entity';
import * as bcrypt from 'bcrypt';

@Injectable()
export class EmployeesService {
  constructor(
    @InjectRepository(Employee) private repo: Repository<Employee>,
    @InjectRepository(User) private users: Repository<User>,
  ) {}

  async create(dto: CreateEmployeeDto) {
    const employee = this.repo.create({
      firstName: dto.firstName,
      lastName: dto.lastName,
      email: dto.email,
      department: dto.department,
      title: dto.title,
    });
    if (dto.managerId) {
      const manager = await this.users.findOne({ where: { id: dto.managerId } });
      if (manager) employee.manager = manager;
    }
    // Ensure a login exists for this employee email (if provided)
    if (dto.email) {
      const existingUser = await this.users.findOne({ where: { email: dto.email } });
      if (!existingUser) {
        const password = process.env.DEFAULT_EMPLOYEE_PASSWORD || 'Employee@123';
        const passwordHash = await bcrypt.hash(password, 10);
        const u = this.users.create({ email: dto.email, passwordHash, role: 'Employee' as any });
        await this.users.save(u);
      }
    }
    return this.repo.save(employee);
  }

  async findAll(query: { page?: number; pageSize?: number; search?: string; department?: string }) {
    const qb = this.repo
      .createQueryBuilder('e')
      .leftJoinAndSelect('e.manager', 'manager')
      .leftJoinAndSelect('e.reviews', 'reviews');

    if (query.search) {
      qb.andWhere('(e.firstName LIKE :q OR e.lastName LIKE :q OR e.email LIKE :q)', { q: `%${query.search}%` });
    }
    if (query.department) {
      qb.andWhere('e.department = :dep', { dep: query.department });
    }
    const page = query.page ?? 1;
    const pageSize = query.pageSize ?? 10;
    qb.skip((page - 1) * pageSize).take(pageSize).orderBy('e.createdAt', 'DESC');
    const [items, total] = await qb.getManyAndCount();
    return { items, total, page, pageSize };
  }

  async findOne(id: number) {
    const employee = await this.repo.findOne({ where: { id }, relations: ['manager', 'reviews'] });
    if (!employee) throw new NotFoundException('Employee not found');
    return employee;
  }

  async findByEmailWithRelations(email: string) {
    const employee = await this.repo.findOne({ where: { email }, relations: ['manager', 'reviews'] });
    if (!employee) throw new NotFoundException('Employee not found');
    return employee;
  }

  async update(id: number, dto: UpdateEmployeeDto) {
    const employee = await this.findOne(id);
    Object.assign(employee, dto);
    if (dto.managerId) {
      const manager = await this.users.findOne({ where: { id: dto.managerId } });
      employee.manager = manager || employee.manager;
    }
    return this.repo.save(employee);
  }

  async remove(id: number) {
    const employee = await this.findOne(id);
    await this.repo.remove(employee);
    return { success: true };
  }
}
