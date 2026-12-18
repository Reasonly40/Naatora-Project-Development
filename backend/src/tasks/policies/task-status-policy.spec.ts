import { ForbiddenException } from '@nestjs/common';
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { BusinessException } from '../../common/exceptions/business.exception';
import { ALLOWED_TRANSITIONS, assertStatusChangeAllowed } from './task-status.policy';

type S = 'TODO' | 'IN_PROGRESS' | 'IN_REVIEW' | 'DONE' | 'CANCELLED';
const ALL: S[] = ['TODO', 'IN_PROGRESS', 'IN_REVIEW', 'DONE', 'CANCELLED'];
const invalidTransition = (e: unknown) => e instanceof BusinessException && e.code === 'INVALID_STATUS_TRANSITION';

const check = (from: S, to: S, role: any, isAssignee = false) =>
  assertStatusChangeAllowed({ from, to, role, isAssignee });

describe('assertStatusChangeAllowed', () => {
  describe('Owner dan Manager', () => {
    for (const role of ['OWNER', 'MANAGER']) {
      it(`${role}: semua perpindahan di tabel diizinkan, selain itu 422`, () => {
        for (const from of ALL) {
          for (const to of ALL.filter((s) => s !== from)) {
            if (ALLOWED_TRANSITIONS[from].includes(to)) {
              assert.doesNotThrow(() => check(from, to, role), `${from}→${to}`);
            } else {
              assert.throws(() => check(from, to, role), invalidTransition, `${from}→${to}`);
            }
          }
        }
      });
    }

    it('boleh mengubah status tugas yang bukan miliknya', () => {
      assert.doesNotThrow(() => check('TODO', 'IN_PROGRESS', 'MANAGER', false));
    });
  });

  describe('alur yang disebut dokumen', () => {
    it('A1: In Progress → In Review', () => assert.doesNotThrow(() => check('IN_PROGRESS', 'IN_REVIEW', 'OWNER')));
    it('A2: In Review → Done', () => assert.doesNotThrow(() => check('IN_REVIEW', 'DONE', 'OWNER')));
    it('A3: Done dibuka kembali → In Progress', () => assert.doesNotThrow(() => check('DONE', 'IN_PROGRESS', 'OWNER')));
    it('Todo tidak bisa langsung Done', () => assert.throws(() => check('TODO', 'DONE', 'OWNER'), invalidTransition));
    it('Done tidak bisa langsung Todo', () => assert.throws(() => check('DONE', 'TODO', 'OWNER'), invalidTransition));
  });

  describe('Member', () => {
    it('boleh pada tugas miliknya untuk perpindahan biasa', () => {
      assert.doesNotThrow(() => check('TODO', 'IN_PROGRESS', 'MEMBER', true));
      assert.doesNotThrow(() => check('IN_PROGRESS', 'IN_REVIEW', 'MEMBER', true));
      assert.doesNotThrow(() => check('IN_REVIEW', 'DONE', 'MEMBER', true));
      assert.doesNotThrow(() => check('DONE', 'IN_PROGRESS', 'MEMBER', true));
    });

    it('ditolak 403 pada tugas yang bukan miliknya', () => {
      assert.throws(() => check('TODO', 'IN_PROGRESS', 'MEMBER', false), ForbiddenException);
    });

    it('tidak boleh membatalkan, walau tugas miliknya', () => {
      for (const from of ['TODO', 'IN_PROGRESS', 'IN_REVIEW'] as S[]) {
        assert.throws(() => check(from, 'CANCELLED', 'MEMBER', true), ForbiddenException, from);
      }
    });

    it('tidak boleh mengaktifkan kembali tugas Cancelled', () => {
      assert.throws(() => check('CANCELLED', 'TODO', 'MEMBER', true), ForbiddenException);
    });

    it('pemeriksaan izin didahulukan: Member bukan assignee tidak tahu apakah transisinya valid', () => {
      assert.throws(() => check('TODO', 'DONE', 'MEMBER', false), ForbiddenException);
    });

    it('perpindahan tidak valid pada tugas miliknya → 422', () => {
      assert.throws(() => check('TODO', 'DONE', 'MEMBER', true), invalidTransition);
    });
  });

  describe('Viewer', () => {
    it('selalu ditolak 403, walau terdaftar sebagai assignee', () => {
      assert.throws(() => check('TODO', 'IN_PROGRESS', 'VIEWER', true), ForbiddenException);
    });
  });

  it('detail error transisi memuat daftar status yang diizinkan', () => {
    try {
      check('TODO', 'DONE', 'OWNER');
      assert.fail('seharusnya melempar error');
    } catch (e) {
      assert.ok(e instanceof BusinessException);
      assert.deepEqual((e.details as any).allowed, ['IN_PROGRESS', 'CANCELLED']);
    }
  });
});