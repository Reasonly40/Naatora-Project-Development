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
exports.UsersService = void 0;
const common_1 = require("@nestjs/common");
const password_service_1 = require("../auth/password.service");
const business_exception_1 = require("../common/exceptions/business.exception");
const prisma_service_1 = require("../prisma/prisma.service");
const user_mapper_1 = require("./user.mapper");
let UsersService = class UsersService {
    prisma;
    passwords;
    constructor(prisma, passwords) {
        this.prisma = prisma;
        this.passwords = passwords;
    }
    async getProfile(userId) {
        const user = await this.prisma.user.findUnique({
            where: { id: userId },
            select: user_mapper_1.USER_PUBLIC_SELECT,
        });
        if (!user)
            throw new common_1.NotFoundException('User not found');
        return (0, user_mapper_1.toUserResponse)(user);
    }
    async updateProfile(userId, dto) {
        const user = await this.prisma.user.update({
            where: { id: userId },
            data: { name: dto.name.trim() },
            select: user_mapper_1.USER_PUBLIC_SELECT,
        });
        return (0, user_mapper_1.toUserResponse)(user);
    }
    async changePassword(userId, dto) {
        const user = await this.prisma.user.findUnique({
            where: { id: userId },
            select: { passwordHash: true },
        });
        if (!user)
            throw new common_1.NotFoundException('User not found');
        const currentOk = await this.passwords.verify(user.passwordHash, dto.currentPassword);
        if (!currentOk) {
            throw new business_exception_1.BusinessException('INVALID_CURRENT_PASSWORD', 'Current password is incorrect');
        }
        if (dto.currentPassword === dto.newPassword) {
            throw new business_exception_1.BusinessException('PASSWORD_UNCHANGED', 'New password must be different from the current password');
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
};
exports.UsersService = UsersService;
exports.UsersService = UsersService = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService,
        password_service_1.PasswordService])
], UsersService);
//# sourceMappingURL=users.service.js.map