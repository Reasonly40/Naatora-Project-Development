import { HttpException, HttpStatus } from '@nestjs/common';

/**
 * Pelanggaran aturan bisnis (BR-xxx) dengan kode error yang stabil untuk frontend.
 * Contoh: throw new BusinessException('LAST_OWNER_REQUIRED', 'Proyek harus memiliki minimal satu Owner');
 */
export class BusinessException extends HttpException {
  constructor(
    public readonly code: string,
    message: string,
    status: HttpStatus = HttpStatus.UNPROCESSABLE_ENTITY,
    public readonly details: unknown = null,
  ) {
    super(message, status);
  }
}
