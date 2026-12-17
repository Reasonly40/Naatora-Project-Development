"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const strict_1 = __importDefault(require("node:assert/strict"));
const node_test_1 = require("node:test");
const password_service_1 = require("./password.service");
(0, node_test_1.describe)('PasswordService', () => {
    const service = new password_service_1.PasswordService();
    (0, node_test_1.it)('menghasilkan hash Argon2id, bukan password asli', async () => {
        const hash = await service.hash('Rahasia123');
        strict_1.default.ok(hash.startsWith('$argon2id$'));
        strict_1.default.ok(!hash.includes('Rahasia123'));
    });
    (0, node_test_1.it)('hash berbeda untuk password yang sama (salt acak)', async () => {
        const a = await service.hash('Rahasia123');
        const b = await service.hash('Rahasia123');
        strict_1.default.notEqual(a, b);
    });
    (0, node_test_1.it)('verify: benar untuk password yang cocok, salah untuk yang tidak', async () => {
        const hash = await service.hash('Rahasia123');
        strict_1.default.equal(await service.verify(hash, 'Rahasia123'), true);
        strict_1.default.equal(await service.verify(hash, 'rahasia123'), false);
    });
    (0, node_test_1.it)('verify: hash kosong atau rusak selalu false dan tidak melempar error', async () => {
        strict_1.default.equal(await service.verify(null, 'apa saja'), false);
        strict_1.default.equal(await service.verify(undefined, 'apa saja'), false);
        strict_1.default.equal(await service.verify('bukan-hash-argon2', 'apa saja'), false);
    });
});
//# sourceMappingURL=password.service.spec.js.map