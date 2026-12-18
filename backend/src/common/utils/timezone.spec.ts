import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { todayInTimezone } from './timezone';

describe('todayInTimezone', () => {
  it('pukul 00:30 WITA sudah hari berikutnya, padahal di UTC masih kemarin', () => {
    const now = new Date('2026-12-17T16:30:00Z'); // = 18 Des 2026 00:30 WITA (UTC+8)
    assert.equal(todayInTimezone('Asia/Makassar', now), '2026-12-18');
    assert.equal(todayInTimezone('UTC', now), '2026-12-17');
  });

  it('pukul 23:30 WITA masih hari yang sama', () => {
    const now = new Date('2026-12-17T15:30:00Z'); // = 17 Des 2026 23:30 WITA
    assert.equal(todayInTimezone('Asia/Makassar', now), '2026-12-17');
  });

  it('berformat YYYY-MM-DD dengan nol di depan', () => {
    assert.equal(todayInTimezone('Asia/Makassar', new Date('2027-01-05T04:00:00Z')), '2027-01-05');
  });

  it('nama zona waktu yang salah melempar error (agar ketahuan saat startup)', () => {
    assert.throws(() => todayInTimezone('Bukan/ZonaWaktu'), RangeError);
  });
});