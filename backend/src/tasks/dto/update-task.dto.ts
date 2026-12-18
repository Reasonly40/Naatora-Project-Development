import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsEnum, IsOptional, IsString, MaxLength, MinLength, ValidateIf } from 'class-validator';
import { IsDateOnly } from '../../common/validators/is-date-only';
import { TaskPriority } from '../../generated/prisma/enums';

const trim = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value);

/** Semua field opsional. Untuk description dan tanggal, null berarti "kosongkan". Status diubah lewat endpoint terpisah. */
export class UpdateTaskDto {
  @ApiPropertyOptional()
  @ValidateIf((o: UpdateTaskDto) => o.title !== undefined) // title tidak boleh null
  @Transform(trim)
  @IsString()
  @MinLength(1)
  @MaxLength(200)
  title?: string;

  @ApiPropertyOptional({ nullable: true })
  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxLength(5000)
  description?: string | null;

  @ApiPropertyOptional({ enum: TaskPriority })
  @ValidateIf((o: UpdateTaskDto) => o.priority !== undefined) // priority tidak boleh null
  @IsEnum(TaskPriority)
  priority?: TaskPriority;

  @ApiPropertyOptional({ example: '2026-12-20', nullable: true })
  @IsOptional()
  @IsDateOnly()
  startDate?: string | null;

  @ApiPropertyOptional({ example: '2026-12-31', nullable: true })
  @IsOptional()
  @IsDateOnly()
  dueDate?: string | null;
}