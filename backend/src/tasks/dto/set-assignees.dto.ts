import { ApiProperty } from '@nestjs/swagger';
import { ArrayMaxSize, ArrayUnique, IsArray, IsUUID } from 'class-validator';

export class SetAssigneesDto {
  @ApiProperty({
    type: [String],
    description: 'Daftar LENGKAP assignee yang diinginkan. Array kosong = hapus semua assignee',
  })
  @IsArray()
  @ArrayUnique()
  @ArrayMaxSize(20)
  @IsUUID('all', { each: true })
  userIds: string[];
}