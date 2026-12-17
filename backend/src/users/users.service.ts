import { Injectable, NotFoundException } from '@nestjs/common';
import { PasswordService } from '../auth/password.service';
import { BusinessException } from '../common/exceptions/business.exception';
import { PrismaService } from '../prisma/prisma.service';
import { ChangePasswordDto } from './dto/change-password.dto';
import { UpdateProfileDto } from './dto/update-profile.dto';
import { USER_PUBLIC_SELECT, UserResponse, toUserResponse } from './user.mapper';

@Injectable()
export class UsersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly passwords: PasswordService,
  ) {}

  // UC-004: lihat profil
  async getProfile(userId: string): Promise<UserResponse> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: USER_PUBLIC_SELECT,
    });
    if (!user) throw new NotFoundException('User not found');
    return toUserResponse(user);
  }

  // UC-004: ubah nama
  async updateProfile(userId: string, dto: UpdateProfileDto): Promise<UserResponse> {
    const user = await this.prisma.user.update({
      where: { id: userId },
      data: { name: dto.name.trim() },
      select: USER_PUBLIC_SELECT,
    });
    return toUserResponse(user);
  }

  // UC-004: ganti password. Semua sesi login dicabut setelahnya.
  async changePassword(userId: string, dto: ChangePasswordDto): Promise<void> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { passwordHash: true },
    });
    if (!user) throw new NotFoundException('User not found');

    const currentOk = await this.passwords.verify(user.passwordHash, dto.currentPassword);
    if (!currentOk) {
      // Sengaja BUKAN 401: frontend akan mengira token kedaluwarsa lalu mencoba refresh.
      throw new BusinessException('INVALID_CURRENT_PASSWORD', 'Current password is incorrect');
    }
    if (dto.currentPassword === dto.newPassword) {
      throw new BusinessException('PASSWORD_UNCHANGED', 'New password must be different from the current password');
    }

    const passwordHash = await this.passwords.hash(dto.newPassword);
    await this.prisma.$transaction([
      this.prisma.user.update({ where: { id: userId }, data: { passwordHash } }),
      this.prisma.refreshToken.updateMany({
        where: { userId, revokedAt: null },
        data: { revokedAt: new Date() },
      }),
    ]);
  }
}