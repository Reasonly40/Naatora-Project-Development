"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.CurrentProjectAccess = exports.AllowArchived = exports.ProjectRoles = exports.OWNER_ONLY = exports.MANAGEMENT_ROLES = exports.ALL_ROLES = exports.ALLOW_ARCHIVED_KEY = exports.PROJECT_ROLES_KEY = void 0;
const common_1 = require("@nestjs/common");
const enums_1 = require("../../generated/prisma/enums");
exports.PROJECT_ROLES_KEY = 'project_roles';
exports.ALLOW_ARCHIVED_KEY = 'project_allow_archived';
exports.ALL_ROLES = [
    enums_1.ProjectRole.OWNER,
    enums_1.ProjectRole.MANAGER,
    enums_1.ProjectRole.MEMBER,
    enums_1.ProjectRole.VIEWER,
];
exports.MANAGEMENT_ROLES = [enums_1.ProjectRole.OWNER, enums_1.ProjectRole.MANAGER];
exports.OWNER_ONLY = [enums_1.ProjectRole.OWNER];
const ProjectRoles = (...roles) => (0, common_1.SetMetadata)(exports.PROJECT_ROLES_KEY, roles);
exports.ProjectRoles = ProjectRoles;
const AllowArchived = () => (0, common_1.SetMetadata)(exports.ALLOW_ARCHIVED_KEY, true);
exports.AllowArchived = AllowArchived;
exports.CurrentProjectAccess = (0, common_1.createParamDecorator)((_data, ctx) => {
    const request = ctx.switchToHttp().getRequest();
    return request.projectAccess;
});
//# sourceMappingURL=project-access.decorators.js.map