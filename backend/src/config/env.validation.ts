import { plainToInstance } from 'class-transformer';
import {
  IsIn,
  IsInt,
  IsNotEmpty,
  IsString,
  Max,
  Min,
  MinLength,
  validateSync,
} from 'class-validator';

export class EnvironmentVariables {
  @IsIn(['development', 'test', 'production'])
  NODE_ENV: string = 'development';

  @IsInt()
  @Min(1)
  @Max(65535)
  PORT: number = 3000;

  @IsString()
  @IsNotEmpty()
  APP_TIMEZONE: string = 'Asia/Makassar';

  @IsString()
  @IsNotEmpty()
  CORS_ORIGIN: string = 'http://localhost:5173';

  @IsString()
  @IsNotEmpty()
  DATABASE_URL: string;

  // Kunci penandatangan access token. Minimal 32 karakter, acak, dan rahasia.
  @IsString()
  @MinLength(32, { message: 'JWT_ACCESS_SECRET minimal 32 karakter' })
  JWT_ACCESS_SECRET: string;

  // Masa berlaku access token (detik). Default 15 menit.
  @IsInt()
  @Min(60)
  ACCESS_TOKEN_TTL_SECONDS: number = 900;

  // Masa berlaku refresh token (hari). Default 7 hari.
  @IsInt()
  @Min(1)
  @Max(90)
  REFRESH_TOKEN_TTL_DAYS: number = 7;

  // 'true' mematikan batas laju (rate limit). Diabaikan di production. Ditulis sebagai teks,
  // karena "false" dari .env akan terbaca sebagai true jika dikonversi otomatis menjadi boolean.
  @IsIn(['true', 'false'])
  RATE_LIMIT_DISABLED: string = 'false';
}

/** Dipanggil ConfigModule saat startup. Aplikasi gagal jalan jika .env tidak valid. */
export function validateEnv(config: Record<string, unknown>): EnvironmentVariables {
  const validated = plainToInstance(EnvironmentVariables, config, {
    enableImplicitConversion: true,
  });
  const errors = validateSync(validated, { skipMissingProperties: false });

  if (errors.length > 0) {
    const messages = errors
      .map((e) => `  - ${e.property}: ${Object.values(e.constraints ?? {}).join(', ')}`)
      .join('\n');
    throw new Error(`Konfigurasi .env tidak valid:\n${messages}`);
  }
  return validated;
}