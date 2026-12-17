import { Injectable } from '@nestjs/common';
import * as argon2 from 'argon2';

// Parameter Argon2id sesuai rekomendasi minimum OWASP (19 MiB memori, 2 iterasi, 1 thread).
const ARGON2_OPTIONS = {
  type: argon2.argon2id,
  memoryCost: 19456,
  timeCost: 2,
  parallelism: 1,
} as const;

@Injectable()
export class PasswordService {
  private dummyHash?: Promise<string>;

  hash(password: string): Promise<string> {
    return argon2.hash(password, ARGON2_OPTIONS);
  }

  /**
   * Memverifikasi password. Jika hash tidak ada (email tidak terdaftar), tetap
   * mengerjakan verifikasi palsu supaya waktu respons tidak membocorkan
   * apakah sebuah email terdaftar atau tidak.
   */
  async verify(hash: string | null | undefined, password: string): Promise<boolean> {
    if (!hash) {
      this.dummyHash ??= this.hash('dummy-password-for-timing');
      await argon2.verify(await this.dummyHash, password).catch(() => false);
      return false;
    }
    try {
      return await argon2.verify(hash, password);
    } catch {
      return false;
    }
  }
}