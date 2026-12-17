import { SetMetadata } from '@nestjs/common';

export const IS_PUBLIC_KEY = 'is_public';

/**
 * Secara bawaan SEMUA endpoint wajib login. Tandai endpoint yang boleh diakses
 * tanpa login (register, login, health) dengan @Public().
 */
export const Public = () => SetMetadata(IS_PUBLIC_KEY, true);