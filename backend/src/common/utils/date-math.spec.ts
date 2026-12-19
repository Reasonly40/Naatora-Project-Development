import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { addDaysToDateOnly, daysBetweenDateOnly } from './date-math';

describe('date-math', () => {
  describe('addDaysToDateOnly', () => {
    it('menambah hari dalam bulan yang sama', () => {
      assert.equal(addDaysToDateOnly('2026-12-10', 7), '2026-12-17');
    });

    it('melewati pergantian bulan dan tahun', () => {
      assert.equal(addDaysToDateOnly('2026-12-30', 5), '2027-01-04');
      assert.equal(addDaysToDateOnly('2026-01-28', 5), '2026-02-02');
    });

    it('memperhitungkan tahun kabisat', () => {
      assert.equal(addDaysToDateOnly('2028-02-27', 2), '2028-02-29');
      assert.equal(addDaysToDateOnly('2027-02-27', 2), '2027-03-01');
    });

    it('bisa mundur dengan angka negatif, dan 0 tidak mengubah apa pun', () => {
      assert.equal(addDaysToDateOnly('2027-01-03', -5), '2026-12-29');
      assert.equal(addDaysToDateOnly('2026-12-17', 0), '2026-12-17');
    });
  });

  describe('daysBetweenDateOnly', () => {
    it('positif jika tujuan setelah asal', () => {
      assert.equal(daysBetweenDateOnly('2026-12-17', '2026-12-24'), 7);
    });

    it('negatif jika tujuan sebelum asal (tugas terlambat)', () => {
      assert.equal(daysBetweenDateOnly('2026-12-17', '2026-12-12'), -5);
    });

    it('nol untuk tanggal yang sama', () => {
      assert.equal(daysBetweenDateOnly('2026-12-17', '2026-12-17'), 0);
    });

    it('lintas tahun dan tahun kabisat', () => {
      assert.equal(daysBetweenDateOnly('2026-12-30', '2027-01-02'), 3);
      assert.equal(daysBetweenDateOnly('2028-02-28', '2028-03-01'), 2);
    });
  });
});