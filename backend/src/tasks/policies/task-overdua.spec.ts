import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { parseDateOnly } from '../../common/utils/date-only';
import { isOverdue } from './task-overdue';

const task = (due: string | null, status: any) => ({ dueDate: due ? parseDateOnly(due) : null, status });
const TODAY = '2026-12-17';

describe('isOverdue (BR-014, BR-015)', () => {
  it('belum selesai dan deadline sudah lewat → terlambat', () => {
    for (const status of ['TODO', 'IN_PROGRESS', 'IN_REVIEW']) {
      assert.equal(isOverdue(task('2026-12-16', status), TODAY), true, status);
    }
  });

  it('deadline hari ini belum terlambat', () => {
    assert.equal(isOverdue(task('2026-12-17', 'TODO'), TODAY), false);
  });

  it('deadline di masa depan tidak terlambat', () => {
    assert.equal(isOverdue(task('2026-12-18', 'TODO'), TODAY), false);
  });

  it('tugas Done tidak pernah terlambat walau deadline lewat (BR-014)', () => {
    assert.equal(isOverdue(task('2020-01-01', 'DONE'), TODAY), false);
  });

  it('tugas Cancelled tidak dianggap terlambat', () => {
    assert.equal(isOverdue(task('2020-01-01', 'CANCELLED'), TODAY), false);
  });

  it('tanpa deadline tidak pernah terlambat', () => {
    assert.equal(isOverdue(task(null, 'TODO'), TODAY), false);
  });

  it('membandingkan lintas bulan dan tahun dengan benar', () => {
    assert.equal(isOverdue(task('2026-11-30', 'TODO'), '2026-12-01'), true);
    assert.equal(isOverdue(task('2025-12-31', 'TODO'), '2026-01-01'), true);
  });
});