import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { summarizeTasks } from './task-summary';

describe('summarizeTasks (rumus progres BP-006)', () => {
  it('proyek tanpa tugas: total 0 dan progres 0 (tidak error karena bagi nol)', () => {
    const s = summarizeTasks([]);
    assert.equal(s.total, 0);
    assert.equal(s.progressPercent, 0);
  });

  it('progres = Done / total', () => {
    const s = summarizeTasks([
      { status: 'DONE', count: 1 },
      { status: 'TODO', count: 3 },
    ]);
    assert.equal(s.total, 4);
    assert.equal(s.progressPercent, 25);
  });

  it('tugas Cancelled tidak dihitung dalam penyebut', () => {
    const s = summarizeTasks([
      { status: 'DONE', count: 2 },
      { status: 'TODO', count: 2 },
      { status: 'CANCELLED', count: 4 },
    ]);
    assert.equal(s.total, 8);
    assert.equal(s.progressPercent, 50); // 2 / (8 - 4)
  });

  it('semua tugas Cancelled: progres 0, bukan error', () => {
    assert.equal(summarizeTasks([{ status: 'CANCELLED', count: 3 }]).progressPercent, 0);
  });

  it('semua Done: 100', () => {
    assert.equal(summarizeTasks([{ status: 'DONE', count: 5 }]).progressPercent, 100);
  });

  it('membulatkan ke bilangan bulat', () => {
    const s = summarizeTasks([
      { status: 'DONE', count: 1 },
      { status: 'TODO', count: 2 },
    ]);
    assert.equal(s.progressPercent, 33);
  });

  it('menjumlahkan beberapa baris dengan status sama', () => {
    const s = summarizeTasks([
      { status: 'IN_PROGRESS', count: 1 },
      { status: 'IN_PROGRESS', count: 2 },
    ]);
    assert.equal(s.byStatus.IN_PROGRESS, 3);
  });
});