import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { AppModule } from '../app.module';
import { UsersService } from '../users/users.service';
import { Role } from '../common/enums/role.enum';
import { getRepositoryToken } from '@nestjs/typeorm';
import { Employee } from '../employees/employee.entity';
import { Repository } from 'typeorm';
import { ReviewsService } from '../reviews/reviews.service';

async function bootstrap() {
  const app = await NestFactory.createApplicationContext(AppModule, { logger: ['error', 'warn', 'log'] });
  try {
    const users = app.get(UsersService);
    const employeesRepo = app.get<Repository<Employee>>(getRepositoryToken(Employee));
    const reviews = app.get(ReviewsService);

    // Create users if not exist
    const adminEmail = 'admin@epms.local';
    const managerEmail = 'manager@epms.local';
    const employeeEmail = 'employee@epms.local';

    const ensureUser = async (email: string, password: string, role: Role) => {
      const existing = await users.findByEmail(email);
      if (existing) return existing;
      return users.create(email, password, role);
    };

    const admin = await ensureUser(adminEmail, 'Admin@123', Role.Admin);
    const manager = await ensureUser(managerEmail, 'Manager@123', Role.Manager);
    await ensureUser(employeeEmail, 'Employee@123', Role.Employee);

    // Create employees
    const john = employeesRepo.create({ firstName: 'John', lastName: 'Doe', email: 'john@example.com', department: 'Sales', title: 'Sales Exec', manager });
    const jane = employeesRepo.create({ firstName: 'Jane', lastName: 'Smith', email: 'jane@example.com', department: 'Engineering', title: 'Software Engineer', manager });
    await employeesRepo.save([john, jane]);

    // Create sample reviews
    await reviews.create({ employeeId: john.id, rating: 4, comments: 'Good performance' }, { id: manager.id, role: manager.role } as any);
    await reviews.create({ employeeId: jane.id, rating: 5, comments: 'Outstanding!' }, { id: manager.id, role: manager.role } as any);

    console.log('Seed completed. Admin:', adminEmail, 'Manager:', managerEmail);
  } finally {
    await app.close();
  }
}

bootstrap().catch((e) => {
  console.error(e);
  process.exit(1);
});
