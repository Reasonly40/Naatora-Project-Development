"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const common_1 = require("@nestjs/common");
const strict_1 = __importDefault(require("node:assert/strict"));
const node_test_1 = require("node:test");
const business_exception_1 = require("../../common/exceptions/business.exception");
const task_status_policy_1 = require("./task-status.policy");
const ALL = ['TODO', 'IN_PROGRESS', 'IN_REVIEW', 'DONE', 'CANCELLED'];
const invalidTransition = (e) => e instanceof business_exception_1.BusinessException && e.code === 'INVALID_STATUS_TRANSITION';
const check = (from, to, role, isAssignee = false) => (0, task_status_policy_1.assertStatusChangeAllowed)({ from, to, role, isAssignee });
(0, node_test_1.describe)('assertStatusChangeAllowed', () => {
    (0, node_test_1.describe)('Owner dan Manager', () => {
        for (const role of ['OWNER', 'MANAGER']) {
            (0, node_test_1.it)(`${role}: semua perpindahan di tabel diizinkan, selain itu 422`, () => {
                for (const from of ALL) {
                    for (const to of ALL.filter((s) => s !== from)) {
                        if (task_status_policy_1.ALLOWED_TRANSITIONS[from].includes(to)) {
                            strict_1.default.doesNotThrow(() => check(from, to, role), `${from}→${to}`);
                        }
                        else {
                            strict_1.default.throws(() => check(from, to, role), invalidTransition, `${from}→${to}`);
                        }
                    }
                }
            });
        }
        (0, node_test_1.it)('boleh mengubah status tugas yang bukan miliknya', () => {
            strict_1.default.doesNotThrow(() => check('TODO', 'IN_PROGRESS', 'MANAGER', false));
        });
    });
    (0, node_test_1.describe)('alur yang disebut dokumen', () => {
        (0, node_test_1.it)('A1: In Progress → In Review', () => strict_1.default.doesNotThrow(() => check('IN_PROGRESS', 'IN_REVIEW', 'OWNER')));
        (0, node_test_1.it)('A2: In Review → Done', () => strict_1.default.doesNotThrow(() => check('IN_REVIEW', 'DONE', 'OWNER')));
        (0, node_test_1.it)('A3: Done dibuka kembali → In Progress', () => strict_1.default.doesNotThrow(() => check('DONE', 'IN_PROGRESS', 'OWNER')));
        (0, node_test_1.it)('Todo tidak bisa langsung Done', () => strict_1.default.throws(() => check('TODO', 'DONE', 'OWNER'), invalidTransition));
        (0, node_test_1.it)('Done tidak bisa langsung Todo', () => strict_1.default.throws(() => check('DONE', 'TODO', 'OWNER'), invalidTransition));
    });
    (0, node_test_1.describe)('Member', () => {
        (0, node_test_1.it)('boleh pada tugas miliknya untuk perpindahan biasa', () => {
            strict_1.default.doesNotThrow(() => check('TODO', 'IN_PROGRESS', 'MEMBER', true));
            strict_1.default.doesNotThrow(() => check('IN_PROGRESS', 'IN_REVIEW', 'MEMBER', true));
            strict_1.default.doesNotThrow(() => check('IN_REVIEW', 'DONE', 'MEMBER', true));
            strict_1.default.doesNotThrow(() => check('DONE', 'IN_PROGRESS', 'MEMBER', true));
        });
        (0, node_test_1.it)('ditolak 403 pada tugas yang bukan miliknya', () => {
            strict_1.default.throws(() => check('TODO', 'IN_PROGRESS', 'MEMBER', false), common_1.ForbiddenException);
        });
        (0, node_test_1.it)('tidak boleh membatalkan, walau tugas miliknya', () => {
            for (const from of ['TODO', 'IN_PROGRESS', 'IN_REVIEW']) {
                strict_1.default.throws(() => check(from, 'CANCELLED', 'MEMBER', true), common_1.ForbiddenException, from);
            }
        });
        (0, node_test_1.it)('tidak boleh mengaktifkan kembali tugas Cancelled', () => {
            strict_1.default.throws(() => check('CANCELLED', 'TODO', 'MEMBER', true), common_1.ForbiddenException);
        });
        (0, node_test_1.it)('pemeriksaan izin didahulukan: Member bukan assignee tidak tahu apakah transisinya valid', () => {
            strict_1.default.throws(() => check('TODO', 'DONE', 'MEMBER', false), common_1.ForbiddenException);
        });
        (0, node_test_1.it)('perpindahan tidak valid pada tugas miliknya → 422', () => {
            strict_1.default.throws(() => check('TODO', 'DONE', 'MEMBER', true), invalidTransition);
        });
    });
    (0, node_test_1.describe)('Viewer', () => {
        (0, node_test_1.it)('selalu ditolak 403, walau terdaftar sebagai assignee', () => {
            strict_1.default.throws(() => check('TODO', 'IN_PROGRESS', 'VIEWER', true), common_1.ForbiddenException);
        });
    });
    (0, node_test_1.it)('detail error transisi memuat daftar status yang diizinkan', () => {
        try {
            check('TODO', 'DONE', 'OWNER');
            strict_1.default.fail('seharusnya melempar error');
        }
        catch (e) {
            strict_1.default.ok(e instanceof business_exception_1.BusinessException);
            strict_1.default.deepEqual(e.details.allowed, ['IN_PROGRESS', 'CANCELLED']);
        }
    });
});
//# sourceMappingURL=task-status-policy.spec.js.map