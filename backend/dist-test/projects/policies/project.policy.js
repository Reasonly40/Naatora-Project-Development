"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.OPEN_TASK_STATUSES = exports.SETTABLE_PROJECT_STATUSES = void 0;
exports.assertDatesConsistent = assertDatesConsistent;
const business_exception_1 = require("../../common/exceptions/business.exception");
const enums_1 = require("../../generated/prisma/enums");
exports.SETTABLE_PROJECT_STATUSES = [
    enums_1.ProjectStatus.PLANNING,
    enums_1.ProjectStatus.ACTIVE,
    enums_1.ProjectStatus.ON_HOLD,
    enums_1.ProjectStatus.COMPLETED,
];
exports.OPEN_TASK_STATUSES = [
    enums_1.TaskStatus.TODO,
    enums_1.TaskStatus.IN_PROGRESS,
    enums_1.TaskStatus.IN_REVIEW,
];
function assertDatesConsistent(startDate, targetEndDate) {
    if (startDate && targetEndDate && targetEndDate < startDate) {
        throw new business_exception_1.BusinessException('VALIDATION_ERROR', 'Validation failed', 400, [
            { field: 'targetEndDate', messages: ['targetEndDate must not be earlier than startDate'] },
        ]);
    }
}
//# sourceMappingURL=project.policy.js.map