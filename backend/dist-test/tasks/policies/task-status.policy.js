"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.ALLOWED_TRANSITIONS = void 0;
exports.assertStatusChangeAllowed = assertStatusChangeAllowed;
const common_1 = require("@nestjs/common");
const business_exception_1 = require("../../common/exceptions/business.exception");
const enums_1 = require("../../generated/prisma/enums");
exports.ALLOWED_TRANSITIONS = {
    TODO: [enums_1.TaskStatus.IN_PROGRESS, enums_1.TaskStatus.CANCELLED],
    IN_PROGRESS: [enums_1.TaskStatus.IN_REVIEW, enums_1.TaskStatus.DONE, enums_1.TaskStatus.TODO, enums_1.TaskStatus.CANCELLED],
    IN_REVIEW: [enums_1.TaskStatus.DONE, enums_1.TaskStatus.IN_PROGRESS, enums_1.TaskStatus.CANCELLED],
    DONE: [enums_1.TaskStatus.IN_PROGRESS],
    CANCELLED: [enums_1.TaskStatus.TODO],
};
function assertStatusChangeAllowed(params) {
    const { from, to, role, isAssignee } = params;
    const isManagement = role === enums_1.ProjectRole.OWNER || role === enums_1.ProjectRole.MANAGER;
    if (!isManagement) {
        if (role !== enums_1.ProjectRole.MEMBER) {
            throw new common_1.ForbiddenException('Your role does not allow this action');
        }
        if (!isAssignee) {
            throw new common_1.ForbiddenException('You can only change the status of tasks assigned to you');
        }
        if (from === enums_1.TaskStatus.CANCELLED || to === enums_1.TaskStatus.CANCELLED) {
            throw new common_1.ForbiddenException('Only an Owner or Manager can cancel a task or reactivate a cancelled one');
        }
    }
    if (!exports.ALLOWED_TRANSITIONS[from].includes(to)) {
        throw new business_exception_1.BusinessException('INVALID_STATUS_TRANSITION', `Cannot change task status from ${from} to ${to}`, 422, {
            from,
            to,
            allowed: exports.ALLOWED_TRANSITIONS[from],
        });
    }
}
//# sourceMappingURL=task-status.policy.js.map