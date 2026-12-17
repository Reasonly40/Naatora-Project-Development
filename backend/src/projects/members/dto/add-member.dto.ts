import { ApiProperty } from '@nestjs/swagger';
import { IsEmail, IsEnum, MaxLength } from 'class-validator';
import { ProjectRole } from '../../../generated/prisma/enums';

export class AddMemberDto {
  @ApiProperty({ example: 'siti@example.com', description: 'Email akun yang sudah terdaftar' })
  @IsEmail()
  @MaxLength(255)
  email: string;

  @ApiProperty({ enum: ProjectRole, example: 'MEMBER' })
  @IsEnum(ProjectRole)
  role: ProjectRole;
}