import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsOptional, IsString, MaxLength, MinLength, ValidateIf } from 'class-validator';
import { IsDateOnly } from '../../common/validators/is-date-only';

const trim = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value);

/** Semua field opsional. Untuk description dan tanggal, nilai null berarti "kosongkan". */
export class UpdateProjectDto {
  @ApiPropertyOptional({ example: 'Nama baru proyek' })
  @ValidateIf((o: UpdateProjectDto) => o.name !== undefined) // name tidak boleh null
  @Transform(trim)
  @IsString()
  @MinLength(2)
  @MaxLength(150)
  name?: string;

  @ApiPropertyOptional({ nullable: true })
  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxLength(5000)
  description?: string | null;

  @ApiPropertyOptional({ example: '2026-12-20', nullable: true })
  @IsOptional()
  @IsDateOnly()
  startDate?: string | null;

  @ApiPropertyOptional({ example: '2027-03-31', nullable: true })
  @IsOptional()
  @IsDateOnly()
  targetEndDate?: string | null;
}