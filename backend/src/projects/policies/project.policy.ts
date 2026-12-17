import { BusinessException } from '../../common/exceptions/business.exception';
import { ProjectStatus, TaskStatus } from '../../generated/prisma/enums';

/** Status yang boleh dipilih Owner secara manual. ARCHIVED hanya lewat endpoint archive. */
export const SETTABLE_PROJECT_STATUSES = [
  ProjectStatus.PLANNING,
  ProjectStatus.ACTIVE,
  ProjectStatus.ON_HOLD,
  ProjectStatus.COMPLETED,
] as const;

/** Tugas yang masih dianggap "belum selesai". */
export const OPEN_TASK_STATUSES: TaskStatus[] = [
  TaskStatus.TODO,
  TaskStatus.IN_PROGRESS,
  TaskStatus.IN_REVIEW,
];

/** UC-005 E2 / UC-007 E2: target selesai tidak boleh sebelum tanggal mulai. */
export function assertDatesConsistent(startDate: Date | null, targetEndDate: Date | null): void {
  if (startDate && targetEndDate && targetEndDate < startDate) {
    throw new BusinessException('VALIDATION_ERROR', 'Validation failed', 400, [
      { field: 'targetEndDate', messages: ['targetEndDate must not be earlier than startDate'] },
    ]);
  }
}