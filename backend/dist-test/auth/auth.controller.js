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
var __param = (this && this.__param) || function (paramIndex, decorator) {
    return function (target, key) { decorator(target, key, paramIndex); }
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.AuthController = void 0;
const common_1 = require("@nestjs/common");
const config_1 = require("@nestjs/config");
const swagger_1 = require("@nestjs/swagger");
const throttler_1 = require("@nestjs/throttler");
const response_message_decorator_1 = require("../common/decorators/response-message.decorator");
const auth_constants_1 = require("./auth.constants");
const auth_service_1 = require("./auth.service");
const public_decorator_1 = require("./decorators/public.decorator");
const login_dto_1 = require("./dto/login.dto");
const register_dto_1 = require("./dto/register.dto");
const ONE_MINUTE = 60_000;
let AuthController = class AuthController {
    auth;
    isProduction;
    constructor(auth, config) {
        this.auth = auth;
        this.isProduction = config.get('NODE_ENV') === 'production';
    }
    register(dto) {
        return this.auth.register(dto);
    }
    async login(dto, reply) {
        const result = await this.auth.login(dto);
        return this.respondWithSession(reply, result);
    }
    async refresh(request, reply) {
        try {
            const result = await this.auth.refresh(request.cookies[auth_constants_1.REFRESH_COOKIE_NAME]);
            return this.respondWithSession(reply, result);
        }
        catch (error) {
            this.clearRefreshCookie(reply);
            throw error;
        }
    }
    async logout(request, reply) {
        await this.auth.logout(request.cookies[auth_constants_1.REFRESH_COOKIE_NAME]);
        this.clearRefreshCookie(reply);
        return null;
    }
    respondWithSession(reply, result) {
        reply.setCookie(auth_constants_1.REFRESH_COOKIE_NAME, result.refreshToken, {
            httpOnly: true,
            secure: this.isProduction,
            sameSite: 'lax',
            path: auth_constants_1.REFRESH_COOKIE_PATH,
            expires: result.refreshExpiresAt,
        });
        return { accessToken: result.accessToken, expiresIn: result.expiresIn, user: result.user };
    }
    clearRefreshCookie(reply) {
        reply.clearCookie(auth_constants_1.REFRESH_COOKIE_NAME, { path: auth_constants_1.REFRESH_COOKIE_PATH });
    }
};
exports.AuthController = AuthController;
__decorate([
    (0, common_1.Post)('register'),
    (0, throttler_1.Throttle)({ default: { limit: 5, ttl: ONE_MINUTE } }),
    (0, swagger_1.ApiOperation)({ summary: 'Daftar akun baru' }),
    (0, response_message_decorator_1.ResponseMessage)('Account registered successfully'),
    __param(0, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [register_dto_1.RegisterDto]),
    __metadata("design:returntype", void 0)
], AuthController.prototype, "register", null);
__decorate([
    (0, common_1.Post)('login'),
    (0, common_1.HttpCode)(200),
    (0, throttler_1.Throttle)({ default: { limit: 10, ttl: ONE_MINUTE } }),
    (0, swagger_1.ApiOperation)({ summary: 'Login. Refresh token dikirim lewat cookie HttpOnly' }),
    (0, response_message_decorator_1.ResponseMessage)('Login successful'),
    __param(0, (0, common_1.Body)()),
    __param(1, (0, common_1.Res)({ passthrough: true })),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [login_dto_1.LoginDto, Object]),
    __metadata("design:returntype", Promise)
], AuthController.prototype, "login", null);
__decorate([
    (0, common_1.Post)('refresh'),
    (0, common_1.HttpCode)(200),
    (0, throttler_1.Throttle)({ default: { limit: 30, ttl: ONE_MINUTE } }),
    (0, swagger_1.ApiOperation)({ summary: 'Minta access token baru memakai refresh token di cookie' }),
    (0, response_message_decorator_1.ResponseMessage)('Token refreshed successfully'),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Res)({ passthrough: true })),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, Object]),
    __metadata("design:returntype", Promise)
], AuthController.prototype, "refresh", null);
__decorate([
    (0, common_1.Post)('logout'),
    (0, common_1.HttpCode)(200),
    (0, swagger_1.ApiOperation)({ summary: 'Logout dan cabut sesi ini' }),
    (0, response_message_decorator_1.ResponseMessage)('Logged out successfully'),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Res)({ passthrough: true })),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, Object]),
    __metadata("design:returntype", Promise)
], AuthController.prototype, "logout", null);
exports.AuthController = AuthController = __decorate([
    (0, swagger_1.ApiTags)('Auth'),
    (0, public_decorator_1.Public)(),
    (0, common_1.Controller)('auth'),
    __metadata("design:paramtypes", [auth_service_1.AuthService,
        config_1.ConfigService])
], AuthController);
//# sourceMappingURL=auth.controller.js.map