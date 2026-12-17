import { ConflictException, Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { BusinessException } from '../common/exceptions/business.exception';
import { Prisma } from '../generated/prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { USER_PUBLIC_SELECT, UserResponse, toUserResponse } from '../users/user.mapper';
import { JwtPayload } from './auth.types';
import { LoginDto } from './dto/login.dto';
import { RegisterDto } from './dto/register.dto';
import { PasswordService } from './password.service';

export interface Session {
  accessToken: string;
  expiresIn: number; // detik
  refreshToken: string; // nilai mentah, dikirim lewat cookie HttpOnly
  refreshExpiresAt: Date;
}

export interface LoginResult extends Session {
  user: UserResponse;
}

/** Token mentah tidak pernah disimpan. Database hanya menyimpan hash-nya. */
export function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

@Injectable()
export class AuthService {
  private readonly accessTtlSeconds: number;
  private readonly refreshTtlMs: number;

  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
    private readonly passwords: PasswordService,
    config: ConfigService,
  ) {
    this.accessTtlSeconds = config.get<number>('ACCESS_TOKEN_TTL_SECONDS', 900);
    this.refreshTtlMs = config.get<number>('REFRESH_TOKEN_TTL_DAYS', 7) * 24 * 60 * 60 * 1000;
  }

  // UC-001: Registrasi
  async register(dto: RegisterDto): Promise<UserResponse> {
    const email = normalizeEmail(dto.email);

    const existing = await this.prisma.user.findUnique({ where: { email }, select: { id: true } });
    if (existing) {
      throw new ConflictException('Email is already registered');
    }

    const passwordHash = await this.passwords.hash(dto.password);
    try {
      const user = await this.prisma.user.create({
        data: { name: dto.name.trim(), email, passwordHash },
        select: USER_PUBLIC_SELECT,
      });
      return toUserResponse(user);
    } catch (error) {
      // Dua registrasi bersamaan dengan email yang sama: yang kedua ditolak oleh unique constraint.
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        throw new ConflictException('Email is already registered');
      }
      throw error;
    }
  }

  // UC-002: Login
  async login(dto: LoginDto): Promise<LoginResult> {
    const user = await this.prisma.user.findUnique({
      where: { email: normalizeEmail(dto.email) },
      select: { ...USER_PUBLIC_SELECT, passwordHash: true, isActive: true },
    });

    const passwordOk = await this.passwords.verify(user?.passwordHash, dto.password);
    if (!user || !passwordOk || !user.isActive) {
      // Pesan sama untuk semua kegagalan: tidak membocorkan apakah email terdaftar.
      throw new BusinessException('INVALID_CREDENTIALS', 'Invalid email or password', 401);
    }

    const session = await this.issueSession(this.prisma, user, randomUUID());
    return { ...session, user: toUserResponse(user) };
  }

  /**
   * Menukar refresh token dengan sepasang token baru (rotasi).
   * Refresh token yang sudah dipakai lalu dipakai LAGI dianggap dicuri:
   * seluruh rantai sesinya dicabut.
   */
  async refresh(rawToken: string | undefined): Promise<LoginResult> {
    if (!rawToken) {
      throw new UnauthorizedException('Refresh token is missing');
    }

    const stored = await this.prisma.refreshToken.findUnique({
      where: { tokenHash: hashToken(rawToken) },
      include: { user: { select: { ...USER_PUBLIC_SELECT, isActive: true } } },
    });
    if (!stored) {
      throw new UnauthorizedException('Invalid refresh token');
    }

    if (stored.revokedAt) {
      await this.revokeFamily(stored.familyId);
      throw new UnauthorizedException('Refresh token has already been used');
    }
    if (stored.expiresAt.getTime() <= Date.now()) {
      throw new UnauthorizedException('Session has expired, please log in again');
    }
    if (!stored.user.isActive) {
      throw new UnauthorizedException('Account is not active');
    }

    return this.prisma.$transaction(async (tx) => {
      // updateMany + syarat revokedAt: null menjamin hanya SATU permintaan yang berhasil memakai token ini.
      const claimed = await tx.refreshToken.updateMany({
        where: { id: stored.id, revokedAt: null },
        data: { revokedAt: new Date() },
      });
      if (claimed.count === 0) {
        throw new UnauthorizedException('Refresh token has already been used');
      }
      const session = await this.issueSession(tx, stored.user, stored.familyId);
      return { ...session, user: toUserResponse(stored.user) };
    });
  }

  // UC-003: Logout (selalu berhasil, aman dipanggil berulang)
  async logout(rawToken: string | undefined): Promise<void> {
    if (!rawToken) return;
    const stored = await this.prisma.refreshToken.findUnique({
      where: { tokenHash: hashToken(rawToken) },
      select: { familyId: true },
    });
    if (stored) {
      await this.revokeFamily(stored.familyId);
    }
  }

  private async revokeFamily(familyId: string): Promise<void> {
    await this.prisma.refreshToken.updateMany({
      where: { familyId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
  }

  private async issueSession(
    db: Pick<PrismaService, 'refreshToken'>,
    user: { id: string; systemRole: JwtPayload['role'] },
    familyId: string,
  ): Promise<Session> {
    const payload: JwtPayload = { sub: user.id, role: user.systemRole };
    const accessToken = await this.jwt.signAsync(payload, { expiresIn: this.accessTtlSeconds });

    const refreshToken = randomBytes(48).toString('base64url');
    const refreshExpiresAt = new Date(Date.now() + this.refreshTtlMs);
    await db.refreshToken.create({
      data: {
        userId: user.id,
        tokenHash: hashToken(refreshToken),
        familyId,
        expiresAt: refreshExpiresAt,
      },
    });

    return { accessToken, expiresIn: this.accessTtlSeconds, refreshToken, refreshExpiresAt };
  }
}