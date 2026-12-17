"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const common_1 = require("@nestjs/common");
const jwt_1 = require("@nestjs/jwt");
const strict_1 = __importDefault(require("node:assert/strict"));
const node_crypto_1 = require("node:crypto");
const node_test_1 = require("node:test");
const business_exception_1 = require("../common/exceptions/business.exception");
const auth_service_1 = require("./auth.service");
const password_service_1 = require("./password.service");
class FakeDb {
    users = [];
    tokens = [];
    user = {
        findUnique: async ({ where }) => this.users.find((u) => (where.email ? u.email === where.email : u.id === where.id)) ?? null,
        create: async ({ data }) => {
            const user = { id: (0, node_crypto_1.randomUUID)(), systemRole: 'USER', isActive: true, createdAt: new Date(), ...data };
            this.users.push(user);
            return user;
        },
    };
    refreshToken = {
        create: async ({ data }) => {
            this.tokens.push({ id: (0, node_crypto_1.randomUUID)(), revokedAt: null, createdAt: new Date(), ...data });
        },
        findUnique: async ({ where, include }) => {
            const token = this.tokens.find((t) => t.tokenHash === where.tokenHash);
            if (!token)
                return null;
            return include?.user ? { ...token, user: this.users.find((u) => u.id === token.userId) } : token;
        },
        updateMany: async ({ where, data }) => {
            const hits = this.tokens.filter((t) => (where.id === undefined || t.id === where.id) &&
                (where.familyId === undefined || t.familyId === where.familyId) &&
                (where.revokedAt !== null || t.revokedAt === null));
            hits.forEach((t) => Object.assign(t, data));
            return { count: hits.length };
        },
    };
    $transaction = async (fn) => fn(this);
}
const fakeConfig = { get: (_key, fallback) => fallback };
(0, node_test_1.describe)('AuthService', () => {
    let db;
    let service;
    (0, node_test_1.beforeEach)(() => {
        db = new FakeDb();
        const jwt = new jwt_1.JwtService({ secret: 'x'.repeat(40) });
        service = new auth_service_1.AuthService(db, jwt, new password_service_1.PasswordService(), fakeConfig);
    });
    const register = () => service.register({ name: ' Budi ', email: 'Budi@Example.com', password: 'Rahasia123' });
    (0, node_test_1.describe)('register', () => {
        (0, node_test_1.it)('menormalkan email ke huruf kecil dan merapikan nama', async () => {
            const user = await register();
            strict_1.default.equal(user.email, 'budi@example.com');
            strict_1.default.equal(user.name, 'Budi');
        });
        (0, node_test_1.it)('menyimpan hash, bukan password asli, dan tidak mengembalikannya', async () => {
            const user = await register();
            strict_1.default.ok(db.users[0].passwordHash.startsWith('$argon2id$'));
            strict_1.default.equal(user.passwordHash, undefined);
        });
        (0, node_test_1.it)('menolak email yang sudah terdaftar walau beda huruf besar/kecil', async () => {
            await register();
            await strict_1.default.rejects(() => service.register({ name: 'Lain', email: 'BUDI@example.COM', password: 'Rahasia123' }), common_1.ConflictException);
        });
    });
    (0, node_test_1.describe)('login', () => {
        (0, node_test_1.beforeEach)(async () => {
            await register();
        });
        (0, node_test_1.it)('berhasil dan menyimpan HASH refresh token, bukan token mentahnya', async () => {
            const result = await service.login({ email: 'budi@example.com', password: 'Rahasia123' });
            strict_1.default.ok(result.accessToken.split('.').length === 3);
            strict_1.default.equal(db.tokens.length, 1);
            strict_1.default.equal(db.tokens[0].tokenHash, (0, auth_service_1.hashToken)(result.refreshToken));
            strict_1.default.notEqual(db.tokens[0].tokenHash, result.refreshToken);
        });
        (0, node_test_1.it)('password salah dan email tak terdaftar menghasilkan error yang sama', async () => {
            const wrongPassword = await service
                .login({ email: 'budi@example.com', password: 'salah' })
                .catch((e) => e);
            const unknownEmail = await service
                .login({ email: 'hantu@example.com', password: 'salah' })
                .catch((e) => e);
            strict_1.default.ok(wrongPassword instanceof business_exception_1.BusinessException);
            strict_1.default.ok(unknownEmail instanceof business_exception_1.BusinessException);
            strict_1.default.equal(wrongPassword.code, 'INVALID_CREDENTIALS');
            strict_1.default.equal(unknownEmail.code, 'INVALID_CREDENTIALS');
            strict_1.default.equal(wrongPassword.message, unknownEmail.message);
        });
        (0, node_test_1.it)('menolak akun yang dinonaktifkan', async () => {
            db.users[0].isActive = false;
            await strict_1.default.rejects(() => service.login({ email: 'budi@example.com', password: 'Rahasia123' }), (e) => e.code === 'INVALID_CREDENTIALS');
        });
    });
    (0, node_test_1.describe)('refresh', () => {
        (0, node_test_1.beforeEach)(async () => {
            await register();
        });
        (0, node_test_1.it)('memutar token: yang lama dicabut, yang baru satu keluarga', async () => {
            const first = await service.login({ email: 'budi@example.com', password: 'Rahasia123' });
            const second = await service.refresh(first.refreshToken);
            strict_1.default.notEqual(second.refreshToken, first.refreshToken);
            strict_1.default.equal(db.tokens.length, 2);
            strict_1.default.ok(db.tokens[0].revokedAt);
            strict_1.default.equal(db.tokens[1].revokedAt, null);
            strict_1.default.equal(db.tokens[0].familyId, db.tokens[1].familyId);
        });
        (0, node_test_1.it)('token yang dipakai ulang mencabut SELURUH keluarga sesi', async () => {
            const first = await service.login({ email: 'budi@example.com', password: 'Rahasia123' });
            const second = await service.refresh(first.refreshToken);
            await strict_1.default.rejects(() => service.refresh(first.refreshToken), common_1.UnauthorizedException);
            await strict_1.default.rejects(() => service.refresh(second.refreshToken), common_1.UnauthorizedException);
            strict_1.default.ok(db.tokens.every((t) => t.revokedAt));
        });
        (0, node_test_1.it)('menolak token tidak dikenal, kosong, dan kedaluwarsa', async () => {
            await strict_1.default.rejects(() => service.refresh('ngawur'), common_1.UnauthorizedException);
            await strict_1.default.rejects(() => service.refresh(undefined), common_1.UnauthorizedException);
            const session = await service.login({ email: 'budi@example.com', password: 'Rahasia123' });
            db.tokens[0].expiresAt = new Date(Date.now() - 1000);
            await strict_1.default.rejects(() => service.refresh(session.refreshToken), common_1.UnauthorizedException);
        });
    });
    (0, node_test_1.describe)('logout', () => {
        (0, node_test_1.it)('mencabut sesi, aman dipanggil berulang atau tanpa token', async () => {
            await register();
            const session = await service.login({ email: 'budi@example.com', password: 'Rahasia123' });
            await service.logout(session.refreshToken);
            await service.logout(session.refreshToken);
            await service.logout(undefined);
            strict_1.default.ok(db.tokens.every((t) => t.revokedAt));
            await strict_1.default.rejects(() => service.refresh(session.refreshToken), common_1.UnauthorizedException);
        });
    });
});
//# sourceMappingURL=auth.service.spec.js.map