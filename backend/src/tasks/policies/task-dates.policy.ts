import { BusinessException } from '../../common/exceptions/business.exception';

/** BR-016 & UC-012 E2: deadline tidak boleh lebih awal daripada tanggal mulai. */
export function assertTaskDatesConsistent(startDate: Date | null, dueDate: Date | null): void {
  if (startDate && dueDate && dueDate < startDate) {
    throw new BusinessException('VALIDATION_ERROR', 'Validation failed', 400, [
      { field: 'dueDate', messages: ['dueDate must not be earlier than startDate'] },
    ]);
  }
}