import { ApiProperty } from '@nestjs/swagger';
import { IsEnum } from 'class-validator';
import { TaskStatus } from '../../generated/prisma/enums';

export class UpdateTaskStatusDto {
  @ApiProperty({ enum: TaskStatus, example: 'IN_PROGRESS' })
  @IsEnum(TaskStatus)
  status: TaskStatus;
}