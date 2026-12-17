import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { PasswordService } from './password.service';

describe('PasswordService', () => {
  const service = new PasswordService();

  it('menghasilkan hash Argon2id, bukan password asli', async () => {
    const hash = await service.hash('Rahasia123');
    assert.ok(hash.startsWith('$argon2id$'));
    assert.ok(!hash.includes('Rahasia123'));
  });

  it('hash berbeda untuk password yang sama (salt acak)', async () => {
    const a = await service.hash('Rahasia123');
    const b = await service.hash('Rahasia123');
    assert.notEqual(a, b);
  });

  it('verify: benar untuk password yang cocok, salah untuk yang tidak', async () => {
    const hash = await service.hash('Rahasia123');
    assert.equal(await service.verify(hash, 'Rahasia123'), true);
    assert.equal(await service.verify(hash, 'rahasia123'), false);
  });

  it('verify: hash kosong atau rusak selalu false dan tidak melempar error', async () => {
    assert.equal(await service.verify(null, 'apa saja'), false);
    assert.equal(await service.verify(undefined, 'apa saja'), false);
    assert.equal(await service.verify('bukan-hash-argon2', 'apa saja'), false);
  });
});