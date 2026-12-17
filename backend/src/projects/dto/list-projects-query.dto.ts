import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsBoolean, IsIn, IsOptional, IsString, MaxLength } from 'class-validator';
import { PaginationQueryDto } from '../../common/dto/pagination-query.dto';
import { ProjectStatus } from '../../generated/prisma/enums';
import { SETTABLE_PROJECT_STATUSES } from '../policies/project.policy';

export class ListProjectsQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional({ description: 'Cari berdasarkan nama proyek' })
  @IsOptional()
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @MaxLength(100)
  search?: string;

  @ApiPropertyOptional({ enum: SETTABLE_PROJECT_STATUSES })
  @IsOptional()
  @IsIn(SETTABLE_PROJECT_STATUSES)
  status?: ProjectStatus;

  @ApiPropertyOptional({
    default: false,
    description: 'true = tampilkan HANYA proyek yang diarsipkan. Bawaan: proyek arsip disembunyikan',
  })
  @IsOptional()
  @Transform(({ value }) => (value === 'true' ? true : value === 'false' ? false : value))
  @IsBoolean()
  archived?: boolean;
}