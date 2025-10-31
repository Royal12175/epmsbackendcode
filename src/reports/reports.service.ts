import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { PerformanceReview } from '../reviews/review.entity';
import { Employee } from '../employees/employee.entity';
import ExcelJS from 'exceljs';
import PDFDocument from 'pdfkit';
import { Readable } from 'stream';

@Injectable()
export class ReportsService {
  constructor(
    @InjectRepository(PerformanceReview) private reviews: Repository<PerformanceReview>,
    @InjectRepository(Employee) private employees: Repository<Employee>,
  ) {}

  async departmentAverages() {
    // Query avg rating per department
    const qb = this.reviews
      .createQueryBuilder('r')
      .leftJoin('r.employee', 'e')
      .select('e.department', 'department')
      .addSelect('AVG(r.rating)', 'averageRating')
      .addSelect('COUNT(r.id)', 'count')
      .groupBy('e.department')
      .orderBy('averageRating', 'DESC');
    const rows = await qb.getRawMany();
    return rows.map((r) => ({
      department: r.department,
      averageRating: Number(r.averageRating),
      count: Number(r.count),
    }));
  }

  async fetchReviewsForReport(filters: { department?: string; from?: string; to?: string; minRating?: number }) {
    const qb = this.reviews
      .createQueryBuilder('r')
      .leftJoinAndSelect('r.employee', 'e')
      .leftJoinAndSelect('r.reviewer', 'u')
      .orderBy('r.createdAt', 'DESC');
    if (filters.department) qb.andWhere('e.department = :dep', { dep: filters.department });
    if (filters.minRating) qb.andWhere('r.rating >= :min', { min: filters.minRating });
    if (filters.from) qb.andWhere('r.createdAt >= :from', { from: filters.from });
    if (filters.to) qb.andWhere('r.createdAt <= :to', { to: filters.to });
    return qb.getMany();
  }

  async buildExcel(filters: { department?: string; from?: string; to?: string; minRating?: number }) {
    const rows = await this.fetchReviewsForReport(filters);
    const wb = new ExcelJS.Workbook();
    const ws = wb.addWorksheet('Performance Reviews');
    ws.columns = [
      { header: 'Employee', key: 'employee', width: 30 },
      { header: 'Department', key: 'department', width: 20 },
      { header: 'Reviewer', key: 'reviewer', width: 30 },
      { header: 'Rating', key: 'rating', width: 10 },
      { header: 'Comments', key: 'comments', width: 50 },
      { header: 'Date', key: 'date', width: 20 },
    ];
    rows.forEach((r) =>
      ws.addRow({
        employee: `${r.employee.firstName} ${r.employee.lastName}`,
        department: r.employee.department,
        reviewer: r.reviewer ? r.reviewer.email : '—',
        rating: r.rating,
        comments: r.comments || '',
        date: r.createdAt.toISOString().slice(0, 16).replace('T', ' '),
      }),
    );
    const buf = await wb.xlsx.writeBuffer();
    return Buffer.from(buf);
  }

  async buildPdf(filters: { department?: string; from?: string; to?: string; minRating?: number }) {
    const rows = await this.fetchReviewsForReport(filters);
    const doc = new PDFDocument({ margin: 40 });
    const stream = new Readable({ read() {} });
    const chunks: Buffer[] = [];
    doc.on('data', (c) => chunks.push(c as Buffer));
    const done = new Promise<Buffer>((resolve) => {
      doc.on('end', () => resolve(Buffer.concat(chunks)));
    });
    doc.fontSize(18).text('Performance Reviews Report', { underline: true });
    doc.moveDown();
    rows.forEach((r) => {
      doc
        .fontSize(12)
        .text(`Employee: ${r.employee.firstName} ${r.employee.lastName} (${r.employee.department})`)
        .text(`Reviewer: ${r.reviewer ? r.reviewer.email : '—'}`)
        .text(`Rating: ${r.rating}`)
        .text(`Comments: ${r.comments || ''}`)
        .text(`Date: ${r.createdAt.toISOString()}`)
        .moveDown();
    });
    doc.end();
    return done;
  }
}
