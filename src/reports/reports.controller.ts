import { Controller, Get, Query, Res, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { AuthGuard } from '@nestjs/passport';
import { ReportsService } from './reports.service';
import { Roles } from '../common/decorators/roles.decorator';
import { Role } from '../common/enums/role.enum';
import { RolesGuard } from '../common/guards/roles.guard';
import type { Response } from 'express';

@ApiTags('reports')
@ApiBearerAuth()
@UseGuards(AuthGuard('jwt'), RolesGuard)
@Controller('reports')
export class ReportsController {
  constructor(private service: ReportsService) {}

  // Average rating per department
  @Roles(Role.Admin)
  @Get('department-averages')
  departmentAverages() {
    return this.service.departmentAverages();
  }

  // Export reviews as PDF or Excel
  @Roles(Role.Admin)
  @Get('export')
  async export(
    @Res() res: Response,
    @Query('format') format: 'pdf' | 'xlsx' = 'xlsx',
    @Query('department') department?: string,
    @Query('from') from?: string,
    @Query('to') to?: string,
    @Query('minRating') minRating?: number,
  ) {
    const filters = { department, from, to, minRating: minRating ? Number(minRating) : undefined };
    if (format === 'pdf') {
      const pdf = await this.service.buildPdf(filters);
      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader('Content-Disposition', 'attachment; filename="reviews.pdf"');
      return res.send(pdf);
    } else {
      const xlsx = await this.service.buildExcel(filters);
      res.setHeader(
        'Content-Type',
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      );
      res.setHeader('Content-Disposition', 'attachment; filename="reviews.xlsx"');
      return res.send(xlsx);
    }
  }
}
