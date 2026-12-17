"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.assertCanGrantRole = assertCanGrantRole;
exports.assertCanRemoveMember = assertCanRemoveMember;
exports.assertNotLastOwner = assertNotLastOwner;
const common_1 = require("@nestjs/common");
const business_exception_1 = require("../../common/exceptions/business.exception");
const enums_1 = require("../../generated/prisma/enums");
function assertCanGrantRole(actorRole, newRole) {
    if (newRole === enums_1.ProjectRole.OWNER && actorRole !== enums_1.ProjectRole.OWNER) {
        throw new common_1.ForbiddenException('Only an Owner can assign the Owner role');
    }
}
function assertCanRemoveMember(actorRole, targetRole) {
    if (targetRole === enums_1.ProjectRole.OWNER && actorRole !== enums_1.ProjectRole.OWNER) {
        throw new common_1.ForbiddenException('Only an Owner can remove an Owner');
    }
}
function assertNotLastOwner(params) {
    const losesOwnership = params.targetRole === enums_1.ProjectRole.OWNER && params.nextRole !== enums_1.ProjectRole.OWNER;
    if (losesOwnership && params.activeOwnerCount <= 1) {
        throw new business_exception_1.BusinessException('LAST_OWNER_REQUIRED', 'A project must keep at least one Owner. Promote another member to Owner first');
    }
}
//# sourceMappingURL=member.policy.js.map