import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsBoolean, IsIn, IsOptional } from 'class-validator';
import { ProjectStatus } from '../../generated/prisma/enums';
import { SETTABLE_PROJECT_STATUSES } from '../policies/project.policy';

export class UpdateProjectStatusDto {
  @ApiProperty({ enum: SETTABLE_PROJECT_STATUSES, example: 'ACTIVE' })
  @IsIn(SETTABLE_PROJECT_STATUSES)
  status: ProjectStatus;

  @ApiPropertyOptional({
    description: 'Wajib true untuk menyelesaikan proyek yang masih punya tugas belum selesai',
  })
  @IsOptional()
  @IsBoolean()
  force?: boolean;
}