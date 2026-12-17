import { ApiProperty } from '@nestjs/swagger';
import { IsEnum } from 'class-validator';
import { ProjectRole } from '../../../generated/prisma/enums';

export class UpdateMemberRoleDto {
  @ApiProperty({ enum: ProjectRole, example: 'MANAGER' })
  @IsEnum(ProjectRole)
  role: ProjectRole;
}