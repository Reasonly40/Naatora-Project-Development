"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.TaskPriority = exports.TaskStatus = exports.MembershipStatus = exports.ProjectRole = exports.ProjectStatus = exports.SystemRole = void 0;
exports.SystemRole = {
    USER: 'USER',
    ADMIN: 'ADMIN'
};
exports.ProjectStatus = {
    PLANNING: 'PLANNING',
    ACTIVE: 'ACTIVE',
    ON_HOLD: 'ON_HOLD',
    COMPLETED: 'COMPLETED',
    ARCHIVED: 'ARCHIVED'
};
exports.ProjectRole = {
    OWNER: 'OWNER',
    MANAGER: 'MANAGER',
    MEMBER: 'MEMBER',
    VIEWER: 'VIEWER'
};
exports.MembershipStatus = {
    ACTIVE: 'ACTIVE',
    INACTIVE: 'INACTIVE'
};
exports.TaskStatus = {
    TODO: 'TODO',
    IN_PROGRESS: 'IN_PROGRESS',
    IN_REVIEW: 'IN_REVIEW',
    DONE: 'DONE',
    CANCELLED: 'CANCELLED'
};
exports.TaskPriority = {
    LOW: 'LOW',
    MEDIUM: 'MEDIUM',
    HIGH: 'HIGH',
    URGENT: 'URGENT'
};
//# sourceMappingURL=enums.js.map