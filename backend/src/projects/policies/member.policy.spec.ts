import { ForbiddenException } from '@nestjs/common';
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { BusinessException } from '../../common/exceptions/business.exception';
import { assertCanGrantRole, assertCanRemoveMember, assertNotLastOwner } from './member.policy';

describe('member.policy', () => {
  describe('assertCanGrantRole', () => {
    it('Owner boleh memberi role apa pun', () => {
      for (const role of ['OWNER', 'MANAGER', 'MEMBER', 'VIEWER'] as const) {
        assert.doesNotThrow(() => assertCanGrantRole('OWNER', role));
      }
    });

    it('Manager boleh memberi MANAGER, MEMBER, VIEWER, tetapi tidak OWNER', () => {
      for (const role of ['MANAGER', 'MEMBER', 'VIEWER'] as const) {
        assert.doesNotThrow(() => assertCanGrantRole('MANAGER', role));
      }
      assert.throws(() => assertCanGrantRole('MANAGER', 'OWNER'), ForbiddenException);
    });
  });

  describe('assertCanRemoveMember', () => {
    it('Manager tidak boleh mengeluarkan Owner, tetapi boleh mengeluarkan role lain', () => {
      assert.throws(() => assertCanRemoveMember('MANAGER', 'OWNER'), ForbiddenException);
      for (const role of ['MANAGER', 'MEMBER', 'VIEWER'] as const) {
        assert.doesNotThrow(() => assertCanRemoveMember('MANAGER', role));
      }
    });

    it('Owner boleh mengeluarkan siapa pun', () => {
      assert.doesNotThrow(() => assertCanRemoveMember('OWNER', 'OWNER'));
    });
  });

  describe('assertNotLastOwner', () => {
    const lastOwnerError = (e: unknown) => e instanceof BusinessException && e.code === 'LAST_OWNER_REQUIRED';

    it('Owner terakhir tidak boleh diturunkan', () => {
      assert.throws(
        () => assertNotLastOwner({ targetRole: 'OWNER', nextRole: 'MANAGER', activeOwnerCount: 1 }),
        lastOwnerError,
      );
    });

    it('Owner terakhir tidak boleh keluar', () => {
      assert.throws(
        () => assertNotLastOwner({ targetRole: 'OWNER', nextRole: null, activeOwnerCount: 1 }),
        lastOwnerError,
      );
    });

    it('boleh jika masih ada Owner lain', () => {
      assert.doesNotThrow(() => assertNotLastOwner({ targetRole: 'OWNER', nextRole: 'MEMBER', activeOwnerCount: 2 }));
      assert.doesNotThrow(() => assertNotLastOwner({ targetRole: 'OWNER', nextRole: null, activeOwnerCount: 2 }));
    });

    it('tetap Owner (tidak berubah) selalu boleh', () => {
      assert.doesNotThrow(() => assertNotLastOwner({ targetRole: 'OWNER', nextRole: 'OWNER', activeOwnerCount: 1 }));
    });

    it('non-Owner tidak terpengaruh walau hanya ada satu Owner', () => {
      assert.doesNotThrow(() => assertNotLastOwner({ targetRole: 'MEMBER', nextRole: null, activeOwnerCount: 1 }));
    });
  });
});