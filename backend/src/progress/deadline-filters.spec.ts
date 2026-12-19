import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { DUE_SOON_DAYS, dueSoonFilter, needsAttentionFilter, overdueFilter } from './deadline-filters';

const iso = (d: unknown) => (d as Date).toISOString().slice(0, 10);

describe('deadline-filters', () => {
  const TODAY = '2026-12-17';

  it('overdue: deadline SEBELUM hari ini (hari ini belum terlambat), hanya status terbuka', () => {
    const f = overdueFilter(TODAY) as any;
    assert.equal(iso(f.dueDate.lt), '2026-12-17');
    assert.equal(f.dueDate.gte, undefined);
    assert.deepEqual(f.status.in, ['TODO', 'IN_PROGRESS', 'IN_REVIEW']);
  });

  it('overdue tidak pernah menyertakan Done dan Cancelled (BR-014)', () => {
    const f = overdueFilter(TODAY) as any;
    assert.ok(!f.status.in.includes('DONE'));
    assert.ok(!f.status.in.includes('CANCELLED'));
  });

  it('dueSoon: dari hari ini sampai 7 hari ke depan, keduanya termasuk', () => {
    const f = dueSoonFilter(TODAY) as any;
    assert.equal(iso(f.dueDate.gte), '2026-12-17');
    assert.equal(iso(f.dueDate.lte), '2026-12-24');
    assert.equal(DUE_SOON_DAYS, 7);
  });

  it('dueSoon: jumlah hari bisa diatur dan melewati pergantian tahun', () => {
    const f = dueSoonFilter('2026-12-30', 5) as any;
    assert.equal(iso(f.dueDate.lte), '2027-01-04');
  });

  it('overdue dan dueSoon tidak saling tumpang tindih', () => {
    const o = overdueFilter(TODAY) as any;
    const s = dueSoonFilter(TODAY) as any;
    assert.equal(iso(o.dueDate.lt), iso(s.dueDate.gte)); // batasnya bertemu persis di hari ini
  });

  it('needsAttention: semua yang jatuh tempo sampai batas "segera" (terlambat + segera), tanpa batas bawah', () => {
    const f = needsAttentionFilter(TODAY) as any;
    assert.equal(iso(f.dueDate.lte), '2026-12-24');
    assert.equal(f.dueDate.gte, undefined);
    assert.deepEqual(f.status.in, ['TODO', 'IN_PROGRESS', 'IN_REVIEW']);
  });
});