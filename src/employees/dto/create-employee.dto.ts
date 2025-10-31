import { IsOptional, IsString } from 'class-validator';

export class CreateEmployeeDto {
  @IsString()
  firstName: string;

  @IsString()
  lastName: string;

  @IsOptional()
  @IsString()
  email?: string;

  @IsString()
  department: string;

  @IsString()
  title: string;

  @IsOptional()
  managerId?: number;
}
