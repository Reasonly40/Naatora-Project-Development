"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.AuthService = void 0;
exports.hashToken = hashToken;
exports.normalizeEmail = normalizeEmail;
const common_1 = require("@nestjs/common");
const config_1 = require("@nestjs/config");
const jwt_1 = require("@nestjs/jwt");
const node_crypto_1 = require("node:crypto");
const business_exception_1 = require("../common/exceptions/business.exception");
const client_1 = require("../generated/prisma/client");
const prisma_service_1 = require("../prisma/prisma.service");
const user_mapper_1 = require("../users/user.mapper");
const password_service_1 = require("./password.service");
function hashToken(token) {
    return (0, node_crypto_1.createHash)('sha256').update(token).digest('hex');
}
function normalizeEmail(email) {
    return email.trim().toLowerCase();
}
let AuthService = class AuthService {
    prisma;
    jwt;
    passwords;
    accessTtlSeconds;
    refreshTtlMs;
    constructor(prisma, jwt, passwords, config) {
        this.prisma = prisma;
        this.jwt = jwt;
        this.passwords = passwords;
        this.accessTtlSeconds = config.get('ACCESS_TOKEN_TTL_SECONDS', 900);
        this.refreshTtlMs = config.get('REFRESH_TOKEN_TTL_DAYS', 7) * 24 * 60 * 60 * 1000;
    }
    async register(dto) {
        const email = normalizeEmail(dto.email);
        const existing = await this.prisma.user.findUnique({ where: { email }, select: { id: true } });
        if (existing) {
            throw new common_1.ConflictException('Email is already registered');
        }
        const passwordHash = await this.passwords.hash(dto.password);
        try {
            const user = await this.prisma.user.create({
                data: { name: dto.name.trim(), email, passwordHash },
                select: user_mapper_1.USER_PUBLIC_SELECT,
            });
            return (0, user_mapper_1.toUserResponse)(user);
        }
        catch (error) {
            if (error instanceof client_1.Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
                throw new common_1.ConflictException('Email is already registered');
            }
            throw error;
        }
    }
    async login(dto) {
        const user = await this.prisma.user.findUnique({
            where: { email: normalizeEmail(dto.email) },
            select: { ...user_mapper_1.USER_PUBLIC_SELECT, passwordHash: true, isActive: true },
        });
        const passwordOk = await this.passwords.verify(user?.passwordHash, dto.password);
        if (!user || !passwordOk || !user.isActive) {
            throw new business_exception_1.BusinessException('INVALID_CREDENTIALS', 'Invalid email or password', 401);
        }
        const session = await this.issueSession(this.prisma, user, (0, node_crypto_1.randomUUID)());
        return { ...session, user: (0, user_mapper_1.toUserResponse)(user) };
    }
    async refresh(rawToken) {
        if (!rawToken) {
            throw new common_1.UnauthorizedException('Refresh token is missing');
        }
        const stored = await this.prisma.refreshToken.findUnique({
            where: { tokenHash: hashToken(rawToken) },
            include: { user: { select: { ...user_mapper_1.USER_PUBLIC_SELECT, isActive: true } } },
        });
        if (!stored) {
            throw new common_1.UnauthorizedException('Invalid refresh token');
        }
        if (stored.revokedAt) {
            await this.revokeFamily(stored.familyId);
            throw new common_1.UnauthorizedException('Refresh token has already been used');
        }
        if (stored.expiresAt.getTime() <= Date.now()) {
            throw new common_1.UnauthorizedException('Session has expired, please log in again');
        }
        if (!stored.user.isActive) {
            throw new common_1.UnauthorizedException('Account is not active');
        }
        return this.prisma.$transaction(async (tx) => {
            const claimed = await tx.refreshToken.updateMany({
                where: { id: stored.id, revokedAt: null },
                data: { revokedAt: new Date() },
            });
            if (claimed.count === 0) {
                throw new common_1.UnauthorizedException('Refresh token has already been used');
            }
            const session = await this.issueSession(tx, stored.user, stored.familyId);
            return { ...session, user: (0, user_mapper_1.toUserResponse)(stored.user) };
        });
    }
    async logout(rawToken) {
        if (!rawToken)
            return;
        const stored = await this.prisma.refreshToken.findUnique({
            where: { tokenHash: hashToken(rawToken) },
            select: { familyId: true },
        });
        if (stored) {
            await this.revokeFamily(stored.familyId);
        }
    }
    async revokeFamily(familyId) {
        await this.prisma.refreshToken.updateMany({
            where: { familyId, revokedAt: null },
            data: { revokedAt: new Date() },
        });
    }
    async issueSession(db, user, familyId) {
        const payload = { sub: user.id, role: user.systemRole };
        const accessToken = await this.jwt.signAsync(payload, { expiresIn: this.accessTtlSeconds });
        const refreshToken = (0, node_crypto_1.randomBytes)(48).toString('base64url');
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
};
exports.AuthService = AuthService;
exports.AuthService = AuthService = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService,
        jwt_1.JwtService,
        password_service_1.PasswordService,
        config_1.ConfigService])
], AuthService);
//# sourceMappingURL=auth.service.js.map