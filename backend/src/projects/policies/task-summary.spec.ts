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

  it('membulatkan ke dua desimal', () => {
    const one = summarizeTasks([
      { status: 'DONE', count: 1 },
      { status: 'TODO', count: 2 },
    ]);
    assert.equal(one.progressPercent, 33.33);
    const two = summarizeTasks([
      { status: 'DONE', count: 2 },
      { status: 'TODO', count: 1 },
    ]);
    assert.equal(two.progressPercent, 66.67);
  });

  it('contoh resmi BP-006: 2 Todo, 3 In Progress, 1 In Review, 3 Done, 1 Cancelled → 33.33%', () => {
    const s = summarizeTasks([
      { status: 'TODO', count: 2 },
      { status: 'IN_PROGRESS', count: 3 },
      { status: 'IN_REVIEW', count: 1 },
      { status: 'DONE', count: 3 },
      { status: 'CANCELLED', count: 1 },
    ]);
    assert.equal(s.total, 10);
    assert.equal(s.countable, 9);
    assert.equal(s.progressPercent, 33.33);
  });

  it('countable = total dikurangi Cancelled', () => {
    const s = summarizeTasks([
      { status: 'DONE', count: 2 },
      { status: 'CANCELLED', count: 3 },
    ]);
    assert.equal(s.countable, 2);
  });

  it('menjumlahkan beberapa baris dengan status sama', () => {
    const s = summarizeTasks([
      { status: 'IN_PROGRESS', count: 1 },
      { status: 'IN_PROGRESS', count: 2 },
    ]);
    assert.equal(s.byStatus.IN_PROGRESS, 3);
  });
});