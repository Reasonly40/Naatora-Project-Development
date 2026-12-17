import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { formatDateOnly, isValidDateOnly, parseDateOnly } from './date-only';

describe('date-only', () => {
  it('menerima tanggal kalender yang valid', () => {
    assert.equal(isValidDateOnly('2026-12-20'), true);
    assert.equal(isValidDateOnly('2028-02-29'), true); // tahun kabisat
  });

  it('menolak tanggal yang tidak ada di kalender', () => {
    assert.equal(isValidDateOnly('2026-02-30'), false);
    assert.equal(isValidDateOnly('2027-02-29'), false); // bukan tahun kabisat
    assert.equal(isValidDateOnly('2026-13-01'), false);
  });

  it('menolak format selain YYYY-MM-DD dan bukan string', () => {
    for (const bad of ['20-12-2026', '2026-12-20T10:00:00Z', '2026/12/20', '', null, undefined, 20261220]) {
      assert.equal(isValidDateOnly(bad), false, String(bad));
    }
  });

  it('parse lalu format menghasilkan tanggal yang sama, tanpa pergeseran zona waktu', () => {
    assert.equal(formatDateOnly(parseDateOnly('2026-12-20')), '2026-12-20');
    assert.equal(formatDateOnly(parseDateOnly('2026-01-01')), '2026-01-01');
    assert.equal(formatDateOnly(null), null);
  });
});