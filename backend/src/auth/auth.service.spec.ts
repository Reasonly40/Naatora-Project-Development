import { ConflictException, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { beforeEach, describe, it } from 'node:test';
import { BusinessException } from '../common/exceptions/business.exception';
import { AuthService, hashToken } from './auth.service';
import { PasswordService } from './password.service';

/**
 * Database palsu di memori: cukup untuk menguji logika AuthService
 * tanpa PostgreSQL. Hanya meniru method Prisma yang dipakai.
 */
class FakeDb {
  users: any[] = [];
  tokens: any[] = [];

  user = {
    findUnique: async ({ where }: any) =>
      this.users.find((u) => (where.email ? u.email === where.email : u.id === where.id)) ?? null,
    create: async ({ data }: any) => {
      const user = { id: randomUUID(), systemRole: 'USER', isActive: true, createdAt: new Date(), ...data };
      this.users.push(user);
      return user;
    },
  };

  refreshToken = {
    create: async ({ data }: any) => {
      this.tokens.push({ id: randomUUID(), revokedAt: null, createdAt: new Date(), ...data });
    },
    findUnique: async ({ where, include }: any) => {
      const token = this.tokens.find((t) => t.tokenHash === where.tokenHash);
      if (!token) return null;
      return include?.user ? { ...token, user: this.users.find((u) => u.id === token.userId) } : token;
    },
    updateMany: async ({ where, data }: any) => {
      const hits = this.tokens.filter(
        (t) =>
          (where.id === undefined || t.id === where.id) &&
          (where.familyId === undefined || t.familyId === where.familyId) &&
          (where.revokedAt !== null || t.revokedAt === null),
      );
      hits.forEach((t) => Object.assign(t, data));
      return { count: hits.length };
    },
  };

  $transaction = async (fn: (tx: FakeDb) => Promise<unknown>) => fn(this);
}

const fakeConfig = { get: (_key: string, fallback: unknown) => fallback } as any;

describe('AuthService', () => {
  let db: FakeDb;
  let service: AuthService;

  beforeEach(() => {
    db = new FakeDb();
    const jwt = new JwtService({ secret: 'x'.repeat(40) });
    service = new AuthService(db as any, jwt, new PasswordService(), fakeConfig);
  });

  const register = () => service.register({ name: ' Budi ', email: 'Budi@Example.com', password: 'Rahasia123' });

  describe('register', () => {
    it('menormalkan email ke huruf kecil dan merapikan nama', async () => {
      const user = await register();
      assert.equal(user.email, 'budi@example.com');
      assert.equal(user.name, 'Budi');
    });

    it('menyimpan hash, bukan password asli, dan tidak mengembalikannya', async () => {
      const user = await register();
      assert.ok(db.users[0].passwordHash.startsWith('$argon2id$'));
      assert.equal((user as any).passwordHash, undefined);
    });

    it('menolak email yang sudah terdaftar walau beda huruf besar/kecil', async () => {
      await register();
      await assert.rejects(
        () => service.register({ name: 'Lain', email: 'BUDI@example.COM', password: 'Rahasia123' }),
        ConflictException,
      );
    });
  });

  describe('login', () => {
    beforeEach(async () => {
      await register();
    });

    it('berhasil dan menyimpan HASH refresh token, bukan token mentahnya', async () => {
      const result = await service.login({ email: 'budi@example.com', password: 'Rahasia123' });
      assert.ok(result.accessToken.split('.').length === 3);
      assert.equal(db.tokens.length, 1);
      assert.equal(db.tokens[0].tokenHash, hashToken(result.refreshToken));
      assert.notEqual(db.tokens[0].tokenHash, result.refreshToken);
    });

    it('password salah dan email tak terdaftar menghasilkan error yang sama', async () => {
      const wrongPassword = await service
        .login({ email: 'budi@example.com', password: 'salah' })
        .catch((e: BusinessException) => e);
      const unknownEmail = await service
        .login({ email: 'hantu@example.com', password: 'salah' })
        .catch((e: BusinessException) => e);
      assert.ok(wrongPassword instanceof BusinessException);
      assert.ok(unknownEmail instanceof BusinessException);
      assert.equal(wrongPassword.code, 'INVALID_CREDENTIALS');
      assert.equal(unknownEmail.code, 'INVALID_CREDENTIALS');
      assert.equal(wrongPassword.message, unknownEmail.message);
    });

    it('menolak akun yang dinonaktifkan', async () => {
      db.users[0].isActive = false;
      await assert.rejects(
        () => service.login({ email: 'budi@example.com', password: 'Rahasia123' }),
        (e: BusinessException) => e.code === 'INVALID_CREDENTIALS',
      );
    });
  });

  describe('refresh', () => {
    beforeEach(async () => {
      await register();
    });

    it('memutar token: yang lama dicabut, yang baru satu keluarga', async () => {
      const first = await service.login({ email: 'budi@example.com', password: 'Rahasia123' });
      const second = await service.refresh(first.refreshToken);

      assert.notEqual(second.refreshToken, first.refreshToken);
      assert.equal(db.tokens.length, 2);
      assert.ok(db.tokens[0].revokedAt);
      assert.equal(db.tokens[1].revokedAt, null);
      assert.equal(db.tokens[0].familyId, db.tokens[1].familyId);
    });

    it('token yang dipakai ulang mencabut SELURUH keluarga sesi', async () => {
      const first = await service.login({ email: 'budi@example.com', password: 'Rahasia123' });
      const second = await service.refresh(first.refreshToken);

      await assert.rejects(() => service.refresh(first.refreshToken), UnauthorizedException); // pencuri
      await assert.rejects(() => service.refresh(second.refreshToken), UnauthorizedException); // korban ikut keluar
      assert.ok(db.tokens.every((t) => t.revokedAt));
    });

    it('menolak token tidak dikenal, kosong, dan kedaluwarsa', async () => {
      await assert.rejects(() => service.refresh('ngawur'), UnauthorizedException);
      await assert.rejects(() => service.refresh(undefined), UnauthorizedException);

      const session = await service.login({ email: 'budi@example.com', password: 'Rahasia123' });
      db.tokens[0].expiresAt = new Date(Date.now() - 1000);
      await assert.rejects(() => service.refresh(session.refreshToken), UnauthorizedException);
    });
  });

  describe('logout', () => {
    it('mencabut sesi, aman dipanggil berulang atau tanpa token', async () => {
      await register();
      const session = await service.login({ email: 'budi@example.com', password: 'Rahasia123' });

      await service.logout(session.refreshToken);
      await service.logout(session.refreshToken);
      await service.logout(undefined);

      assert.ok(db.tokens.every((t) => t.revokedAt));
      await assert.rejects(() => service.refresh(session.refreshToken), UnauthorizedException);
    });
  });
});