"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const common_1 = require("@nestjs/common");
const strict_1 = __importDefault(require("node:assert/strict"));
const node_test_1 = require("node:test");
const business_exception_1 = require("../../common/exceptions/business.exception");
const member_policy_1 = require("./member.policy");
(0, node_test_1.describe)('member.policy', () => {
    (0, node_test_1.describe)('assertCanGrantRole', () => {
        (0, node_test_1.it)('Owner boleh memberi role apa pun', () => {
            for (const role of ['OWNER', 'MANAGER', 'MEMBER', 'VIEWER']) {
                strict_1.default.doesNotThrow(() => (0, member_policy_1.assertCanGrantRole)('OWNER', role));
            }
        });
        (0, node_test_1.it)('Manager boleh memberi MANAGER, MEMBER, VIEWER, tetapi tidak OWNER', () => {
            for (const role of ['MANAGER', 'MEMBER', 'VIEWER']) {
                strict_1.default.doesNotThrow(() => (0, member_policy_1.assertCanGrantRole)('MANAGER', role));
            }
            strict_1.default.throws(() => (0, member_policy_1.assertCanGrantRole)('MANAGER', 'OWNER'), common_1.ForbiddenException);
        });
    });
    (0, node_test_1.describe)('assertCanRemoveMember', () => {
        (0, node_test_1.it)('Manager tidak boleh mengeluarkan Owner, tetapi boleh mengeluarkan role lain', () => {
            strict_1.default.throws(() => (0, member_policy_1.assertCanRemoveMember)('MANAGER', 'OWNER'), common_1.ForbiddenException);
            for (const role of ['MANAGER', 'MEMBER', 'VIEWER']) {
                strict_1.default.doesNotThrow(() => (0, member_policy_1.assertCanRemoveMember)('MANAGER', role));
            }
        });
        (0, node_test_1.it)('Owner boleh mengeluarkan siapa pun', () => {
            strict_1.default.doesNotThrow(() => (0, member_policy_1.assertCanRemoveMember)('OWNER', 'OWNER'));
        });
    });
    (0, node_test_1.describe)('assertNotLastOwner', () => {
        const lastOwnerError = (e) => e instanceof business_exception_1.BusinessException && e.code === 'LAST_OWNER_REQUIRED';
        (0, node_test_1.it)('Owner terakhir tidak boleh diturunkan', () => {
            strict_1.default.throws(() => (0, member_policy_1.assertNotLastOwner)({ targetRole: 'OWNER', nextRole: 'MANAGER', activeOwnerCount: 1 }), lastOwnerError);
        });
        (0, node_test_1.it)('Owner terakhir tidak boleh keluar', () => {
            strict_1.default.throws(() => (0, member_policy_1.assertNotLastOwner)({ targetRole: 'OWNER', nextRole: null, activeOwnerCount: 1 }), lastOwnerError);
        });
        (0, node_test_1.it)('boleh jika masih ada Owner lain', () => {
            strict_1.default.doesNotThrow(() => (0, member_policy_1.assertNotLastOwner)({ targetRole: 'OWNER', nextRole: 'MEMBER', activeOwnerCount: 2 }));
            strict_1.default.doesNotThrow(() => (0, member_policy_1.assertNotLastOwner)({ targetRole: 'OWNER', nextRole: null, activeOwnerCount: 2 }));
        });
        (0, node_test_1.it)('tetap Owner (tidak berubah) selalu boleh', () => {
            strict_1.default.doesNotThrow(() => (0, member_policy_1.assertNotLastOwner)({ targetRole: 'OWNER', nextRole: 'OWNER', activeOwnerCount: 1 }));
        });
        (0, node_test_1.it)('non-Owner tidak terpengaruh walau hanya ada satu Owner', () => {
            strict_1.default.doesNotThrow(() => (0, member_policy_1.assertNotLastOwner)({ targetRole: 'MEMBER', nextRole: null, activeOwnerCount: 1 }));
        });
    });
});
//# sourceMappingURL=member.policy.spec.js.map