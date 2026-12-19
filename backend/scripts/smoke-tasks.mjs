// Uji asap Task & Assignment terhadap server yang SEDANG BERJALAN.
// Jalankan: npm run smoke:tasks   (server harus hidup; butuh 5 register, jadi restart server atau tunggu ±1 menit
// jika baru menjalankan skrip uji lain, kecuali RATE_LIMIT_DISABLED=true)
import { assertServerUp, call, check, errCode, fatal, finish, registerAndLogin, section } from './lib.mjs';

const GHOST = '00000000-0000-4000-8000-000000000000';

async function main() {
  await assertServerUp();
  console.log('Menyiapkan 5 pengguna uji dan satu proyek...');
  const owner = await registerAndLogin('owner');
  const mgr = await registerAndLogin('mgr');
  const mem = await registerAndLogin('mem');
  const viewer = await registerAndLogin('viewer');
  const outsider = await registerAndLogin('outsider');
  const as = (u) => ({ token: u.token });

  const project = await call('POST', '/projects', { ...as(owner), body: { name: 'Proyek Uji Tugas' } });
  const pid = project.body.data.id;
  for (const [u, role] of [[mgr, 'MANAGER'], [mem, 'MEMBER'], [viewer, 'VIEWER']]) {
    const r = await call('POST', `/projects/${pid}/members`, { ...as(owner), body: { email: u.email, role } });
    if (r.status !== 201) throw new Error(`gagal menambah ${role}: status ${r.status}`);
  }

  const listAll = async (u = owner, qs = '') => (await call('GET', `/projects/${pid}/tasks?limit=100${qs}`, as(u))).body;
  const ids = (body) => body.data.map((t) => t.id);

  section('Buat tugas');
  const c1 = await call('POST', `/projects/${pid}/tasks`, {
    ...as(mgr),
    body: { title: '  Desain login  ', description: 'Buat mockup', priority: 'HIGH', startDate: '2026-12-01', dueDate: '2099-12-31' },
  });
  const t1 = c1.body?.data;
  check('Manager buat tugas → 201', c1.status === 201, `status ${c1.status}`);
  check('judul dirapikan, status TODO, prioritas HIGH, belum terlambat', t1?.title === 'Desain login' && t1?.status === 'TODO' && t1?.priority === 'HIGH' && t1?.isOverdue === false);
  check('tanpa assignee, tercatat pembuatnya', t1?.assignees?.length === 0 && t1?.createdBy?.id === mgr.id);
  const c2 = await call('POST', `/projects/${pid}/tasks`, { ...as(owner), body: { title: 'Tulis dokumentasi' } });
  const t2 = c2.body?.data;
  check('Owner buat tugas minimal → prioritas bawaan MEDIUM, deskripsi null', c2.status === 201 && t2?.priority === 'MEDIUM' && t2?.description === null);
  const c3 = await call('POST', `/projects/${pid}/tasks`, { ...as(mgr), body: { title: 'Uji login', assigneeIds: [mem.id], dueDate: '2020-01-01' } });
  const t3 = c3.body?.data;
  check('buat tugas sekaligus dengan assignee → 201', c3.status === 201 && t3?.assignees?.length === 1 && t3?.assignees[0].email === mem.email, `status ${c3.status}`);
  check('deadline lampau + belum selesai → isOverdue true', t3?.isOverdue === true);

  const post = (u, body) => call('POST', `/projects/${pid}/tasks`, { ...as(u), body });
  check('Member buat tugas → 403', (await post(mem, { title: 'X' })).status === 403);
  check('Viewer buat tugas → 403', (await post(viewer, { title: 'X' })).status === 403);
  check('bukan anggota buat tugas → 403', (await post(outsider, { title: 'X' })).status === 403);
  check('tanpa login → 401', (await call('POST', `/projects/${pid}/tasks`, { body: { title: 'X' } })).status === 401);
  const vEmpty = await post(owner, { title: '' });
  check('judul kosong → 400 VALIDATION_ERROR', vEmpty.status === 400 && errCode(vEmpty) === 'VALIDATION_ERROR');
  check('judul tidak ada → 400', (await post(owner, { description: 'tanpa judul' })).status === 400);
  const vDates = await post(owner, { title: 'X', startDate: '2026-12-20', dueDate: '2026-12-01' });
  check('deadline sebelum tanggal mulai → 400', vDates.status === 400 && errCode(vDates) === 'VALIDATION_ERROR');
  check('prioritas tidak valid → 400', (await post(owner, { title: 'X', priority: 'SUPER' })).status === 400);
  check('tanggal tidak ada di kalender → 400', (await post(owner, { title: 'X', dueDate: '2026-02-30' })).status === 400);
  check('menyisipkan status saat membuat → 400 (field asing ditolak)', (await post(owner, { title: 'X', status: 'DONE' })).status === 400);
  const aViewer = await post(owner, { title: 'X', assigneeIds: [viewer.id] });
  check('assignee Viewer → 422 ASSIGNEE_NOT_MEMBER', aViewer.status === 422 && errCode(aViewer) === 'ASSIGNEE_NOT_MEMBER', `status ${aViewer.status}`);
  const aOut = await post(owner, { title: 'X', assigneeIds: [outsider.id] });
  check('assignee bukan anggota → 422 ASSIGNEE_NOT_MEMBER', aOut.status === 422 && errCode(aOut) === 'ASSIGNEE_NOT_MEMBER');
  check('assigneeIds bukan UUID → 400', (await post(owner, { title: 'X', assigneeIds: ['abc'] })).status === 400);
  check('assigneeIds duplikat → 400', (await post(owner, { title: 'X', assigneeIds: [mem.id, mem.id] })).status === 400);

  section('Daftar tugas');
  const all = await listAll(viewer);
  check('Viewer boleh melihat daftar; hanya 3 tugas (percobaan gagal tadi tidak meninggalkan data)', all.meta?.total === 3 && all.data.length === 3, `total ${all.meta?.total}`);
  check('bukan anggota → 403', (await call('GET', `/projects/${pid}/tasks`, as(outsider))).status === 403);
  check('filter status=TODO → 3, status=DONE → 0', (await listAll(owner, '&status=TODO')).meta.total === 3 && (await listAll(owner, '&status=DONE')).meta.total === 0);
  check('filter priority=HIGH → 1 (Desain login)', ids(await listAll(owner, '&priority=HIGH')).join() === t1.id);
  check('filter assigneeId → 1 (Uji login)', ids(await listAll(owner, `&assigneeId=${mem.id}`)).join() === t3.id);
  check('pencarian judul tidak peka huruf besar/kecil → 2', (await listAll(owner, '&search=LOGIN')).meta.total === 2);
  check('filter overdue=true → hanya Uji login', ids(await listAll(owner, '&overdue=true')).join() === t3.id);
  check('urut judul A-Z', (await listAll(owner, '&sortBy=title&order=asc')).data.map((t) => t.title).join('|') === 'Desain login|Tulis dokumentasi|Uji login');
  check('urut deadline naik, tugas tanpa deadline di akhir', ids(await listAll(owner, '&sortBy=dueDate&order=asc')).join() === [t3.id, t1.id, t2.id].join());
  const page2 = await call('GET', `/projects/${pid}/tasks?limit=2&page=2`, as(owner));
  check('pagination: halaman 2 berisi 1 tugas, totalPages 2', page2.body.data.length === 1 && page2.body.meta.totalPages === 2 && page2.body.meta.total === 3);
  check('sortBy tidak dikenal → 400', (await call('GET', `/projects/${pid}/tasks?sortBy=password`, as(owner))).status === 400);
  check('limit terlalu besar → 400', (await call('GET', `/projects/${pid}/tasks?limit=1000`, as(owner))).status === 400);
  check('assigneeId bukan UUID → 400', (await call('GET', `/projects/${pid}/tasks?assigneeId=abc`, as(owner))).status === 400);

  section('Detail tugas');
  const d1 = await call('GET', `/tasks/${t1.id}`, as(viewer));
  check('Viewer melihat detail → 200', d1.status === 200 && d1.body?.data?.id === t1.id);
  check('bukan anggota → 403', (await call('GET', `/tasks/${t1.id}`, as(outsider))).status === 403);
  check('tugas tidak ada → 403 (tidak membocorkan keberadaan)', (await call('GET', `/tasks/${GHOST}`, as(owner))).status === 403);
  check('id bukan UUID → 400', (await call('GET', '/tasks/abc', as(owner))).status === 400);

  section('Ubah informasi tugas');
  const patch = (u, id, body) => call('PATCH', `/tasks/${id}`, { ...as(u), body });
  const u1 = await patch(mgr, t1.id, { title: 'Desain login v2', description: null, priority: 'URGENT', dueDate: '2099-06-30' });
  check('Manager ubah tugas → 200', u1.status === 200 && u1.body.data.title === 'Desain login v2' && u1.body.data.priority === 'URGENT' && u1.body.data.description === null, `status ${u1.status}`);
  check('tanggal mulai tidak ikut berubah', u1.body.data.startDate === '2026-12-01' && u1.body.data.dueDate === '2099-06-30');
  check('Member ubah tugas → 403', (await patch(mem, t1.id, { title: 'X' })).status === 403);
  check('Viewer ubah tugas → 403', (await patch(viewer, t1.id, { title: 'X' })).status === 403);
  check('ubah tanpa field → 400', (await patch(owner, t1.id, {})).status === 400);
  check('judul null → 400', (await patch(owner, t1.id, { title: null })).status === 400);
  check('prioritas null → 400', (await patch(owner, t1.id, { priority: null })).status === 400);
  check('mengubah status lewat PATCH biasa → 400', (await patch(owner, t1.id, { status: 'DONE' })).status === 400);
  check('deadline sebelum tanggal mulai (gabungan data lama) → 400', (await patch(owner, t1.id, { dueDate: '2026-11-01' })).status === 400);
  const cleared = await patch(owner, t1.id, { startDate: null, dueDate: null });
  check('tanggal dapat dikosongkan', cleared.status === 200 && cleared.body.data.startDate === null && cleared.body.data.dueDate === null);

  section('Penugasan (assignee)');
  const put = (u, id, userIds) => call('PUT', `/tasks/${id}/assignees`, { ...as(u), body: { userIds } });
  const a1 = await put(mgr, t1.id, [mem.id, mgr.id]);
  check('tetapkan 2 assignee → 200', a1.status === 200 && a1.body.data.assignees.length === 2, `status ${a1.status}`);
  const a2 = await put(mgr, t1.id, []);
  check('daftar kosong menghapus semua assignee', a2.status === 200 && a2.body.data.assignees.length === 0);
  const a3 = await put(mgr, t1.id, [mem.id]);
  check('ditugaskan kembali setelah dicabut → tetap 1 assignee', a3.status === 200 && a3.body.data.assignees.length === 1 && a3.body.data.assignees[0].userId === mem.id);
  const a4 = await put(mgr, t1.id, [mem.id]);
  check('idempoten: mengirim daftar yang sama lagi → 200, tetap 1', a4.status === 200 && a4.body.data.assignees.length === 1);
  check('Member mengubah assignee → 403', (await put(mem, t1.id, [mem.id])).status === 403);
  check('Viewer sebagai assignee → 422', (await put(mgr, t1.id, [viewer.id])).status === 422);
  check('bukan anggota sebagai assignee → 422', (await put(mgr, t1.id, [outsider.id])).status === 422);
  check('daftar assignee duplikat → 400', (await put(mgr, t1.id, [mem.id, mem.id])).status === 400);
  const twentyOne = Array.from({ length: 21 }, (_, i) => `00000000-0000-4000-8000-${String(i).padStart(12, '0')}`);
  check('lebih dari 20 assignee → 400', (await put(mgr, t1.id, twentyOne)).status === 400);
  check('kegagalan tadi tidak mengubah daftar assignee', (await call('GET', `/tasks/${t1.id}`, as(owner))).body.data.assignees.length === 1);

  section('Ubah status');
  const st = (u, id, status) => call('PATCH', `/tasks/${id}/status`, { ...as(u), body: { status } });
  check('Member pada tugas yang bukan miliknya → 403', (await st(mem, t2.id, 'IN_PROGRESS')).status === 403);
  check('Viewer → 403', (await st(viewer, t1.id, 'IN_PROGRESS')).status === 403);
  check('bukan anggota → 403', (await st(outsider, t1.id, 'IN_PROGRESS')).status === 403);
  const s1 = await st(mem, t1.id, 'IN_PROGRESS');
  check('Member (assignee) TODO → IN_PROGRESS → 200', s1.status === 200 && s1.body.data.status === 'IN_PROGRESS', `status ${s1.status}`);
  check('Member membatalkan tugas → 403', (await st(mem, t1.id, 'CANCELLED')).status === 403);
  check('Member IN_PROGRESS → IN_REVIEW → 200', (await st(mem, t1.id, 'IN_REVIEW')).status === 200);
  const s2 = await st(mem, t1.id, 'DONE');
  check('Member IN_REVIEW → DONE → 200, completedAt terisi', s2.status === 200 && s2.body.data.completedAt !== null);
  const s3 = await st(mem, t1.id, 'IN_PROGRESS');
  check('Member membuka kembali DONE → IN_PROGRESS, completedAt dikosongkan', s3.status === 200 && s3.body.data.completedAt === null);
  const bad = await st(owner, t2.id, 'DONE');
  check('TODO → DONE langsung → 422 INVALID_STATUS_TRANSITION', bad.status === 422 && errCode(bad) === 'INVALID_STATUS_TRANSITION', `status ${bad.status}`);
  check('detail error memuat status yang diizinkan', bad.body?.error?.details?.allowed?.includes('IN_PROGRESS'));
  check('status yang sama → 200 (idempoten)', (await st(owner, t2.id, 'TODO')).status === 200);
  check('nilai status tidak dikenal → 400', (await st(owner, t2.id, 'FINISHED')).status === 400);
  const cancel = await st(mgr, t2.id, 'CANCELLED');
  check('Manager membatalkan tugas → 200', cancel.status === 200 && cancel.body.data.status === 'CANCELLED');
  const reopen = await st(mgr, t2.id, 'TODO');
  check('Manager mengaktifkan kembali → TODO', reopen.status === 200 && reopen.body.data.status === 'TODO');
  check('dibatalkan lagi (untuk uji progres)', (await st(mgr, t2.id, 'CANCELLED')).status === 200);

  section('Tugas terlambat');
  check('t3 (deadline 2020, TODO) terlambat', (await call('GET', `/tasks/${t3.id}`, as(owner))).body.data.isOverdue === true);
  check('masih terlambat saat IN_PROGRESS', (await st(mgr, t3.id, 'IN_PROGRESS')).body.data.isOverdue === true);
  const t3done = await st(mgr, t3.id, 'DONE');
  check('setelah DONE tidak lagi terlambat (BR-014)', t3done.status === 200 && t3done.body.data.isOverdue === false);
  check('filter overdue=true kini kosong', (await listAll(owner, '&overdue=true')).meta.total === 0);

  section('Perubahan status bersamaan');
  const t4 = (await post(mgr, { title: 'Tugas balapan' })).body.data;
  await st(mgr, t4.id, 'IN_PROGRESS');
  const [r1, r2] = await Promise.all([st(mgr, t4.id, 'DONE'), st(owner, t4.id, 'IN_REVIEW')]);
  const outcome = [r1.status, r2.status].sort().join();
  check('dua perubahan bersamaan: tepat satu berhasil, yang lain ditolak (409/422), bukan 500', outcome === '200,409' || outcome === '200,422', outcome);

  section('Progres di detail proyek');
  const everything = (await listAll(owner)).data;
  const done = everything.filter((t) => t.status === 'DONE').length;
  const cancelled = everything.filter((t) => t.status === 'CANCELLED').length;
  const countable = everything.length - cancelled;
  const expected = countable === 0 ? 0 : Math.round((done / countable) * 10000) / 100;
  const detail = (await call('GET', `/projects/${pid}`, as(viewer))).body.data;
  check('total tugas di ringkasan = jumlah di daftar', detail.taskSummary.total === everything.length, `${detail.taskSummary.total} vs ${everything.length}`);
  check('Cancelled tidak dihitung dalam progres', cancelled >= 1 && detail.taskSummary.progressPercent === expected, `${detail.taskSummary.progressPercent}% vs ${expected}%`);

  section('Hapus tugas (soft delete)');
  const t5 = (await post(mgr, { title: 'Akan dihapus' })).body.data;
  check('Member menghapus → 403', (await call('DELETE', `/tasks/${t5.id}`, as(mem))).status === 403);
  check('Viewer menghapus → 403', (await call('DELETE', `/tasks/${t5.id}`, as(viewer))).status === 403);
  const before = (await listAll(owner)).meta.total;
  check('Manager menghapus → 200', (await call('DELETE', `/tasks/${t5.id}`, as(mgr))).status === 200);
  check('tidak lagi muncul di daftar', (await listAll(owner)).meta.total === before - 1 && !ids(await listAll(owner)).includes(t5.id));
  check('GET tugas terhapus → 404', (await call('GET', `/tasks/${t5.id}`, as(viewer))).status === 404);
  check('hapus lagi → 404', (await call('DELETE', `/tasks/${t5.id}`, as(mgr))).status === 404);
  check('ubah tugas terhapus → 404', (await patch(mgr, t5.id, { title: 'X' })).status === 404);
  check('ubah status tugas terhapus → 404', (await st(mgr, t5.id, 'IN_PROGRESS')).status === 404);
  const afterDelete = (await call('GET', `/projects/${pid}`, as(owner))).body.data.taskSummary.total;
  check('progres/ringkasan proyek tidak menghitung tugas terhapus', afterDelete === before - 1, `${afterDelete} vs ${before - 1}`);

  section('Anggota yang masih punya tugas aktif');
  const rm = (qs = '') => call('DELETE', `/projects/${pid}/members/${mem.id}${qs}`, as(owner));
  const noReassign = await rm();
  check('dikeluarkan tanpa reassignTo → 422 MEMBER_HAS_ACTIVE_TASKS', noReassign.status === 422 && errCode(noReassign) === 'MEMBER_HAS_ACTIVE_TASKS');
  check('detail memuat jumlah tugas aktif', noReassign.body?.error?.details?.activeTasks >= 1);
  const toViewer = await call('PATCH', `/projects/${pid}/members/${mem.id}`, { ...as(owner), body: { role: 'VIEWER' } });
  check('dijadikan Viewer saat masih punya tugas aktif → 422', toViewer.status === 422 && errCode(toViewer) === 'MEMBER_HAS_ACTIVE_TASKS');
  check('reassignTo = Viewer → 422', (await rm(`?reassignTo=${viewer.id}`)).status === 422);
  check('reassignTo = bukan anggota → 422', (await rm(`?reassignTo=${outsider.id}`)).status === 422);
  check('reassignTo = dirinya sendiri → 422', (await rm(`?reassignTo=${mem.id}`)).status === 422);
  check('reassignTo bukan UUID → 400', (await rm('?reassignTo=abc')).status === 400);
  check('semua penolakan tadi tidak mengeluarkan anggota', (await call('GET', `/projects/${pid}`, as(mem))).status === 200);
  const moved = await rm(`?reassignTo=${mgr.id}`);
  check('dikeluarkan dengan reassignTo = Manager → 200', moved.status === 200, `status ${moved.status}`);
  const t1After = (await call('GET', `/tasks/${t1.id}`, as(owner))).body.data;
  check('tugas belum selesai pindah ke Manager, tidak lagi ke anggota lama', t1After.assignees.some((a) => a.userId === mgr.id) && !t1After.assignees.some((a) => a.userId === mem.id));
  const t3After = (await call('GET', `/tasks/${t3.id}`, as(owner))).body.data;
  check('tugas yang sudah DONE tetap mencatat pengerjanya (riwayat)', t3After.status === 'DONE' && t3After.assignees.some((a) => a.userId === mem.id));
  check('anggota lama kehilangan akses', (await call('GET', `/tasks/${t1.id}`, as(mem))).status === 403);

  section('Proyek diarsipkan (hanya-baca)');
  check('Owner mengarsipkan proyek', (await call('POST', `/projects/${pid}/archive`, as(owner))).status === 200);
  const frozen = [
    ['buat tugas', await post(mgr, { title: 'Saat arsip' })],
    ['ubah tugas', await patch(mgr, t1.id, { title: 'Saat arsip' })],
    ['ubah status', await st(mgr, t1.id, 'IN_REVIEW')],
    ['ubah assignee', await put(mgr, t1.id, [mgr.id])],
    ['hapus tugas', await call('DELETE', `/tasks/${t1.id}`, as(mgr))],
  ];
  for (const [label, r] of frozen) {
    check(`arsip: ${label} → 422 PROJECT_ARCHIVED`, r.status === 422 && errCode(r) === 'PROJECT_ARCHIVED', `status ${r.status}`);
  }
  check('arsip: daftar dan detail tugas tetap bisa dibaca', (await listAll(viewer)).status !== 403 && (await call('GET', `/tasks/${t1.id}`, as(viewer))).status === 200);
  check('Owner memulihkan proyek', (await call('POST', `/projects/${pid}/restore`, as(owner))).status === 200);
  check('setelah restore tugas bisa diubah lagi', (await patch(mgr, t1.id, { title: 'Setelah restore' })).status === 200);

  finish();
}

main().catch(fatal);