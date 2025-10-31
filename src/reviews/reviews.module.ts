import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { PerformanceReview } from './review.entity';
import { Employee } from '../employees/employee.entity';
import { User } from '../users/user.entity';
import { ReviewsService } from './reviews.service';
import { ReviewsController } from './reviews.controller';
import { RolesGuard } from '../common/guards/roles.guard';

@Module({
  imports: [TypeOrmModule.forFeature([PerformanceReview, Employee, User])],
  providers: [ReviewsService, RolesGuard],
  controllers: [ReviewsController],
})
export class ReviewsModule {}
