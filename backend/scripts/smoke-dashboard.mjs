// Uji asap Dashboard & Progress terhadap server yang SEDANG BERJALAN.
// Jalankan: npm run smoke:dashboard   (butuh 3 register; restart server atau tunggu ±1 menit jika baru menjalankan skrip lain,
// kecuali RATE_LIMIT_DISABLED=true). Tanggal uji dihitung dari "hari ini" di zona waktu APP_TIMEZONE (bawaan Asia/Makassar).
import { assertServerUp, call, check, errCode, fatal, finish, registerAndLogin, section } from './lib.mjs';

const TZ = process.env.APP_TIMEZONE ?? 'Asia/Makassar';
const today = new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
const addDays = (d, n) => new Date(Date.parse(`${d}T00:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);
const GHOST = '00000000-0000-4000-8000-000000000000';

async function main() {
  await assertServerUp();
  console.log(`Menyiapkan 3 pengguna uji. Hari ini (${TZ}): ${today}`);
  const A = await registerAndLogin('A');
  const B = await registerAndLogin('B');
  const C = await registerAndLogin('C');
  const as = (u) => ({ token: u.token });
  const dash = async (u) => (await call('GET', '/dashboard', as(u))).body.data;
  const myTasks = async (u, qs = '') => (await call('GET', `/dashboard/my-tasks${qs}`, as(u))).body;

  section('Dashboard kosong (pengguna tanpa proyek dan tugas)');
  const empty = await call('GET', '/dashboard', as(C));
  const e = empty.body?.data;
  check('pengguna baru → 200', empty.status === 200, `status ${empty.status}`);
  check('tidak ada proyek: total 0, daftar kosong, tidak ada "lainnya"', e?.projects?.total === 0 && e?.projects?.items?.length === 0 && e?.projects?.hasMore === false);
  check('tidak ada tugas: semua hitungan 0', e?.myTasks?.total === 0 && e?.myTasks?.overdueCount === 0 && e?.myTasks?.dueSoonCount === 0);
  check('distribusi status tetap lengkap (semua status ada, bernilai 0)', Object.keys(e?.myTasks?.byStatus ?? {}).sort().join() === 'CANCELLED,DONE,IN_PROGRESS,IN_REVIEW,TODO');
  check('tidak ada tenggat', e?.upcomingDeadlines?.length === 0);
  const emptyMy = await myTasks(C);
  check('my-tasks kosong → data [], total 0', emptyMy.data?.length === 0 && emptyMy.meta?.total === 0);
  check('dashboard tanpa login → 401', (await call('GET', '/dashboard')).status === 401);
  check('my-tasks tanpa login → 401', (await call('GET', '/dashboard/my-tasks')).status === 401);

  section('Menyiapkan data: 2 proyek dan beberapa tugas');
  const p1 = (await call('POST', '/projects', { ...as(A), body: { name: 'Proyek Satu' } })).body.data.id;
  const p2 = (await call('POST', '/projects', { ...as(A), body: { name: 'Proyek Dua' } })).body.data.id;
  await call('POST', `/projects/${p1}/members`, { ...as(A), body: { email: B.email, role: 'MEMBER' } });
  const mk = async (pid, title, extra = {}) => (await call('POST', `/projects/${pid}/tasks`, { ...as(A), body: { title, ...extra } })).body.data;
  const st = (id, status) => call('PATCH', `/tasks/${id}/status`, { ...as(A), body: { status } });

  const t1 = await mk(p1, 'Terlambat', { dueDate: addDays(today, -5), assigneeIds: [B.id] });
  const t2 = await mk(p1, 'Segera', { dueDate: addDays(today, 2), assigneeIds: [B.id] });
  const t3 = await mk(p1, 'Jauh', { dueDate: addDays(today, 30), assigneeIds: [B.id] });
  const t4 = await mk(p1, 'Punya A', { assigneeIds: [A.id] });
  const t5 = await mk(p1, 'Selesai', { dueDate: addDays(today, -10), assigneeIds: [B.id] });
  const t6 = await mk(p1, 'Batal', { dueDate: addDays(today, -3), assigneeIds: [B.id] });
  const t7 = await mk(p1, 'Hari ini', { dueDate: today, assigneeIds: [B.id] });
  await st(t2.id, 'IN_PROGRESS');
  await st(t5.id, 'IN_PROGRESS'); await st(t5.id, 'DONE');
  await st(t6.id, 'CANCELLED');
  const pa = await mk(p2, 'P2 selesai'); await st(pa.id, 'IN_PROGRESS'); await st(pa.id, 'DONE');
  const pb = await mk(p2, 'P2 milik A', { assigneeIds: [A.id] });
  await mk(p2, 'P2 lain');
  check('data siap (7 tugas di proyek 1, 3 di proyek 2)', [t1, t2, t3, t4, t5, t6, t7, pa, pb].every((t) => t?.id));

  section('Dashboard Member (B): hanya yang relevan dengannya');
  const b = await dash(B);
  check('proyek yang diikuti: 1 (Proyek Satu), peran MEMBER', b.projects.total === 1 && b.projects.items[0]?.name === 'Proyek Satu' && b.projects.items[0]?.myRole === 'MEMBER');
  check('tugas saya: 6 (tugas milik A dan proyek lain tidak ikut)', b.myTasks.total === 6, `total ${b.myTasks.total}`);
  check('distribusi status: TODO 3, IN_PROGRESS 1, DONE 1, CANCELLED 1', b.myTasks.byStatus.TODO === 3 && b.myTasks.byStatus.IN_PROGRESS === 1 && b.myTasks.byStatus.DONE === 1 && b.myTasks.byStatus.CANCELLED === 1, JSON.stringify(b.myTasks.byStatus));
  check('terlambat = 1 (Done dan Cancelled berdeadline lampau TIDAK dihitung)', b.myTasks.overdueCount === 1, `overdue ${b.myTasks.overdueCount}`);
  check('mendekati deadline = 2 (hari ini dan +2 hari; 7 hari ke depan)', b.myTasks.dueSoonCount === 2 && b.myTasks.dueSoonDays === 7, `soon ${b.myTasks.dueSoonCount}`);
  const up = b.upcomingDeadlines;
  check('perlu perhatian, terurut paling mendesak: Terlambat → Hari ini → Segera', up.map((t) => t.id).join() === [t1.id, t7.id, t2.id].join(), up.map((t) => t.title).join());
  check('tugas terlambat: isOverdue true, 5 hari lewat', up[0]?.isOverdue === true && up[0]?.daysUntilDue === -5);
  check('deadline hari ini: belum terlambat, 0 hari lagi', up[1]?.isOverdue === false && up[1]?.daysUntilDue === 0);
  check('deadline +2 hari: 2 hari lagi', up[2]?.isOverdue === false && up[2]?.daysUntilDue === 2);
  check('tugas "Jauh" (30 hari) dan "Selesai"/"Batal" tidak masuk daftar perhatian', !up.some((t) => [t3.id, t5.id, t6.id].includes(t.id)));
  check('item ringkas tanpa deskripsi/assignee, memuat nama proyek (NFR-PERF-004)', Object.keys(up[0]).sort().join() === 'daysUntilDue,dueDate,id,isOverdue,priority,project,status,title' && up[0].project.name === 'Proyek Satu');

  section('Daftar "tugas saya" (B)');
  const mt = await myTasks(B);
  check('6 tugas, urut deadline naik, tanpa deadline paling akhir', mt.data.map((t) => t.id).join() === [t5.id, t1.id, t6.id, t7.id, t2.id, t3.id].join(), mt.data.map((t) => t.title).join());
  const pg = await myTasks(B, '?limit=4&page=2');
  check('pagination: halaman 2 berisi 2 tugas, totalPages 2', pg.data.length === 2 && pg.meta.totalPages === 2 && pg.meta.total === 6);
  check('filter status=TODO → 3', (await myTasks(B, '?status=TODO')).meta.total === 3);
  check('filter overdue=true → hanya "Terlambat"', (await myTasks(B, '?overdue=true')).data.map((t) => t.id).join() === t1.id);
  check('filter projectId proyek 1 → 6, proyek 2 → 0', (await myTasks(B, `?projectId=${p1}`)).meta.total === 6 && (await myTasks(B, `?projectId=${p2}`)).meta.total === 0);
  check('status tidak dikenal → 400', (await call('GET', '/dashboard/my-tasks?status=FINISHED', as(B))).status === 400);
  check('projectId bukan UUID → 400', (await call('GET', '/dashboard/my-tasks?projectId=abc', as(B))).status === 400);
  check('limit 0 → 400', (await call('GET', '/dashboard/my-tasks?limit=0', as(B))).status === 400);

  section('Dashboard Owner (A): ringkasan proyek dan progres');
  const a = await dash(A);
  check('proyek yang diikuti: 2, keduanya PLANNING', a.projects.total === 2 && a.projects.byStatus.PLANNING === 2);
  const i1 = a.projects.items.find((p) => p.id === p1);
  const i2 = a.projects.items.find((p) => p.id === p2);
  check('Proyek Satu: 7 tugas, progres 16.67% (1 Done / (7 − 1 Cancelled) → 1/6), 1 terlambat, peran OWNER', i1?.taskTotal === 7 && i1?.progressPercent === 16.67 && i1?.overdueCount === 1 && i1?.myRole === 'OWNER', JSON.stringify(i1));
  check('Proyek Dua: 3 tugas, progres 33.33%', i2?.taskTotal === 3 && i2?.progressPercent === 33.33 && i2?.overdueCount === 0, JSON.stringify(i2));
  check('tugas saya (A): 2 — "Punya A" dan "P2 milik A"', a.myTasks.total === 2 && a.myTasks.overdueCount === 0, `total ${a.myTasks.total}`);

  section('Progres proyek (UC-018)');
  const pr = await call('GET', `/projects/${p1}/progress`, as(B));
  const g = pr.body?.data;
  check('Member boleh melihat progres → 200', pr.status === 200, `status ${pr.status}`);
  check('total 7, diperhitungkan 6, selesai 1, progres 16.67', g?.total === 7 && g?.countable === 6 && g?.doneCount === 1 && g?.progressPercent === 16.67, JSON.stringify({ t: g?.total, c: g?.countable, d: g?.doneCount, p: g?.progressPercent }));
  check('distribusi status mencakup SEMUA tugas proyek: TODO 4, IN_PROGRESS 1, DONE 1, CANCELLED 1', g?.byStatus?.TODO === 4 && g?.byStatus?.IN_PROGRESS === 1 && g?.byStatus?.DONE === 1 && g?.byStatus?.CANCELLED === 1 && g?.byStatus?.IN_REVIEW === 0);
  check('terlambat 1, mendekati deadline 2', g?.overdueCount === 1 && g?.dueSoonCount === 2);
  check('daftar keterlambatan: "Terlambat", 5 hari, assignee Member', g?.overdueTasks?.length === 1 && g.overdueTasks[0].id === t1.id && g.overdueTasks[0].daysOverdue === 5 && g.overdueTasks[0].assignees[0]?.userId === B.id && g.hasMoreOverdue === false);
  const pr2 = (await call('GET', `/projects/${p2}/progress`, as(A))).body.data;
  check('Proyek Dua: progres 33.33, tidak ada keterlambatan', pr2.progressPercent === 33.33 && pr2.doneCount === 1 && pr2.countable === 3 && pr2.overdueTasks.length === 0);
  check('bukan anggota → 403', (await call('GET', `/projects/${p1}/progress`, as(C))).status === 403);
  check('proyek tidak ada → 403', (await call('GET', `/projects/${GHOST}/progress`, as(A))).status === 403);
  check('id bukan UUID → 400', (await call('GET', '/projects/abc/progress', as(A))).status === 400);
  check('tanpa login → 401', (await call('GET', `/projects/${p1}/progress`)).status === 401);

  section('Kasus tepi progres (A1, A2, A3)');
  const p3 = (await call('POST', '/projects', { ...as(A), body: { name: 'Proyek Tepi' } })).body.data.id;
  const empty3 = (await call('GET', `/projects/${p3}/progress`, as(A))).body.data;
  check('A1 proyek tanpa tugas → 0%', empty3.total === 0 && empty3.progressPercent === 0);
  const x = await mk(p3, 'Dibatalkan'); await st(x.id, 'CANCELLED');
  const allCancelled = (await call('GET', `/projects/${p3}/progress`, as(A))).body.data;
  check('A3 semua tugas Cancelled → 0%, tidak ada yang diperhitungkan', allCancelled.total === 1 && allCancelled.countable === 0 && allCancelled.progressPercent === 0);
  const y = await mk(p3, 'Selesai'); await st(y.id, 'IN_PROGRESS'); await st(y.id, 'DONE');
  const allDone = (await call('GET', `/projects/${p3}/progress`, as(A))).body.data;
  check('A2 semua tugas (yang diperhitungkan) Done → 100%', allDone.countable === 1 && allDone.progressPercent === 100);

  section('Perubahan data mengubah dashboard');
  check('mencabut assignee dari tugas → hilang dari tugas saya', (await call('PUT', `/tasks/${t3.id}/assignees`, { ...as(A), body: { userIds: [] } })).status === 200 && (await dash(B)).myTasks.total === 5);
  const beforeArchive = (await dash(A)).projects.total;
  check('Owner mengarsipkan Proyek Dua', (await call('POST', `/projects/${p2}/archive`, as(A))).status === 200);
  const afterArchive = await dash(A);
  check('proyek arsip hilang dari dashboard (UC-006 E3) dan tugasnya tidak lagi dihitung', afterArchive.projects.total === beforeArchive - 1 && !afterArchive.projects.items.some((p) => p.id === p2) && afterArchive.myTasks.total === 1, `total ${afterArchive.projects.total}, tugas ${afterArchive.myTasks.total}`);
  check('progres proyek arsip tetap bisa dibaca (hanya-baca)', (await call('GET', `/projects/${p2}/progress`, as(A))).status === 200);

  section('Anggota dikeluarkan: dashboard-nya ikut bersih');
  const rm = await call('DELETE', `/projects/${p1}/members/${B.id}?reassignTo=${A.id}`, as(A));
  check('Member dikeluarkan dengan reassignTo = Owner', rm.status === 200, `status ${rm.status}`);
  const bAfter = await dash(B);
  check('dashboard mantan anggota kosong, termasuk tugas Done/Cancelled lamanya', bAfter.projects.total === 0 && bAfter.myTasks.total === 0 && bAfter.upcomingDeadlines.length === 0, JSON.stringify(bAfter.myTasks));
  check('my-tasks mantan anggota kosong', (await myTasks(B)).meta.total === 0);
  const aAfter = await dash(A);
  check('tugas belum selesai milik B pindah ke A (1 + 3 = 4), termasuk yang terlambat', aAfter.myTasks.total === 4 && aAfter.myTasks.overdueCount === 1, JSON.stringify(aAfter.myTasks));
  const cLast = await dash(C);
  check('pengguna C tetap tidak melihat apa pun dari proyek orang lain', cLast.projects.total === 0 && cLast.myTasks.total === 0);

  finish();
}

main().catch(fatal);