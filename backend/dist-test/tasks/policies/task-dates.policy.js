"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.assertTaskDatesConsistent = assertTaskDatesConsistent;
const business_exception_1 = require("../../common/exceptions/business.exception");
function assertTaskDatesConsistent(startDate, dueDate) {
    if (startDate && dueDate && dueDate < startDate) {
        throw new business_exception_1.BusinessException('VALIDATION_ERROR', 'Validation failed', 400, [
            { field: 'dueDate', messages: ['dueDate must not be earlier than startDate'] },
        ]);
    }
}
//# sourceMappingURL=task-dates.policy.js.map