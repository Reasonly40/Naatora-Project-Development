import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsUUID } from 'class-validator';

export class RemoveMemberQueryDto {
  @ApiPropertyOptional({
    description: 'Id anggota yang menerima semua tugas belum selesai milik anggota yang dikeluarkan',
  })
  @IsOptional()
  @IsUUID('all')
  reassignTo?: string;
}