import { Body, Controller, HttpCode, Post, Req, Res } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import type { FastifyReply, FastifyRequest } from 'fastify';
import { ResponseMessage } from '../common/decorators/response-message.decorator';
import { REFRESH_COOKIE_NAME, REFRESH_COOKIE_PATH } from './auth.constants';
import { AuthService, LoginResult } from './auth.service';
import { Public } from './decorators/public.decorator';
import { LoginDto } from './dto/login.dto';
import { RegisterDto } from './dto/register.dto';

const ONE_MINUTE = 60_000;

@ApiTags('Auth')
@Public()
@Controller('auth')
export class AuthController {
  private readonly isProduction: boolean;

  constructor(
    private readonly auth: AuthService,
    config: ConfigService,
  ) {
    this.isProduction = config.get<string>('NODE_ENV') === 'production';
  }

  @Post('register')
  @Throttle({ default: { limit: 5, ttl: ONE_MINUTE } })
  @ApiOperation({ summary: 'Daftar akun baru' })
  @ResponseMessage('Account registered successfully')
  register(@Body() dto: RegisterDto) {
    return this.auth.register(dto);
  }

  @Post('login')
  @HttpCode(200)
  @Throttle({ default: { limit: 10, ttl: ONE_MINUTE } })
  @ApiOperation({ summary: 'Login. Refresh token dikirim lewat cookie HttpOnly' })
  @ResponseMessage('Login successful')
  async login(@Body() dto: LoginDto, @Res({ passthrough: true }) reply: FastifyReply) {
    const result = await this.auth.login(dto);
    return this.respondWithSession(reply, result);
  }

  @Post('refresh')
  @HttpCode(200)
  @Throttle({ default: { limit: 30, ttl: ONE_MINUTE } })
  @ApiOperation({ summary: 'Minta access token baru memakai refresh token di cookie' })
  @ResponseMessage('Token refreshed successfully')
  async refresh(@Req() request: FastifyRequest, @Res({ passthrough: true }) reply: FastifyReply) {
    try {
      const result = await this.auth.refresh(request.cookies[REFRESH_COOKIE_NAME]);
      return this.respondWithSession(reply, result);
    } catch (error) {
      this.clearRefreshCookie(reply); // cookie basi/tidak sah tidak perlu disimpan browser
      throw error;
    }
  }

  @Post('logout')
  @HttpCode(200)
  @ApiOperation({ summary: 'Logout dan cabut sesi ini' })
  @ResponseMessage('Logged out successfully')
  async logout(@Req() request: FastifyRequest, @Res({ passthrough: true }) reply: FastifyReply) {
    await this.auth.logout(request.cookies[REFRESH_COOKIE_NAME]);
    this.clearRefreshCookie(reply);
    return null;
  }

  private respondWithSession(reply: FastifyReply, result: LoginResult) {
    reply.setCookie(REFRESH_COOKIE_NAME, result.refreshToken, {
      httpOnly: true, // tidak bisa dibaca JavaScript di browser (kebal pencurian lewat XSS)
      secure: this.isProduction, // di production hanya lewat HTTPS
      sameSite: 'lax',
      path: REFRESH_COOKIE_PATH,
      expires: result.refreshExpiresAt,
    });
    return { accessToken: result.accessToken, expiresIn: result.expiresIn, user: result.user };
  }

  private clearRefreshCookie(reply: FastifyReply) {
    reply.clearCookie(REFRESH_COOKIE_NAME, { path: REFRESH_COOKIE_PATH });
  }
}