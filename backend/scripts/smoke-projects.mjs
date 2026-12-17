// Uji asap Project & Membership terhadap server yang SEDANG BERJALAN.
// Jalankan: npm run smoke:projects   (server harus hidup; tunggu ±1 menit setelah "npm run smoke")
import { assertServerUp, call, check, errCode, fatal, finish, registerAndLogin, section } from './lib.mjs';

async function main() {
  await assertServerUp();
  console.log('Menyiapkan 4 pengguna uji...');
  const owner = await registerAndLogin('owner');
  const manager = await registerAndLogin('manager');
  const member = await registerAndLogin('member');
  const outsider = await registerAndLogin('outsider');

  const as = (u) => ({ token: u.token });

  section('Buat proyek');
  const created = await call('POST', '/projects', {
    ...as(owner),
    body: { name: '  Proyek Uji  ', description: 'Deskripsi', startDate: '2026-12-20', targetEndDate: '2027-03-31' },
  });
  check('buat proyek → 201', created.status === 201, `status ${created.status}`);
  const projectId = created.body?.data?.id;
  const p = created.body?.data;
  check('nama dirapikan, status PLANNING, pembuat = OWNER', p?.name === 'Proyek Uji' && p?.status === 'PLANNING' && p?.myRole === 'OWNER');
  check('tanggal berformat YYYY-MM-DD', p?.startDate === '2026-12-20' && p?.targetEndDate === '2027-03-31');
  check('ringkasan tugas kosong, progres 0', p?.taskSummary?.total === 0 && p?.taskSummary?.progressPercent === 0);
  const noName = await call('POST', '/projects', { ...as(owner), body: { name: '' } });
  check('nama kosong → 400', noName.status === 400 && errCode(noName) === 'VALIDATION_ERROR');
  const badDate = await call('POST', '/projects', { ...as(owner), body: { name: 'X Y', startDate: '2026-02-30' } });
  check('tanggal tidak valid (30 Feb) → 400', badDate.status === 400, `status ${badDate.status}`);
  const reversed = await call('POST', '/projects', { ...as(owner), body: { name: 'X Y', startDate: '2026-12-20', targetEndDate: '2026-12-01' } });
  check('target selesai sebelum mulai → 400', reversed.status === 400 && errCode(reversed) === 'VALIDATION_ERROR');
  check('tanpa login → 401', (await call('POST', '/projects', { body: { name: 'Tanpa Login' } })).status === 401);

  section('Akses & daftar proyek');
  check('GET detail oleh Owner → 200', (await call('GET', `/projects/${projectId}`, as(owner))).status === 200);
  const outsiderGet = await call('GET', `/projects/${projectId}`, as(outsider));
  check('bukan anggota → 403', outsiderGet.status === 403 && errCode(outsiderGet) === 'FORBIDDEN');
  const ghost = await call('GET', '/projects/00000000-0000-4000-8000-000000000000', as(owner));
  check('proyek tidak ada → 403 (tidak membocorkan keberadaan)', ghost.status === 403, `status ${ghost.status}`);
  check('id bukan UUID → 400', (await call('GET', '/projects/abc', as(owner))).status === 400);
  const ownerList = await call('GET', '/projects', as(owner));
  check('daftar milik Owner berisi proyek ini', ownerList.body?.data?.some((x) => x.id === projectId) && ownerList.body?.meta?.total >= 1);
  const outsiderList = await call('GET', '/projects', as(outsider));
  check('daftar milik non-anggota kosong', outsiderList.status === 200 && outsiderList.body?.data?.length === 0);
  const searched = await call('GET', '/projects?search=proyek%20UJI', as(owner));
  check('pencarian tidak peka huruf besar/kecil', searched.body?.data?.some((x) => x.id === projectId));
  const miss = await call('GET', '/projects?search=tidak-akan-ketemu', as(owner));
  check('pencarian tanpa hasil → daftar kosong', miss.body?.data?.length === 0);
  check('query asing ditolak → 400', (await call('GET', '/projects?foo=1', as(owner))).status === 400);

  section('Tambah anggota');
  const addManager = await call('POST', `/projects/${projectId}/members`, { ...as(owner), body: { email: manager.email.toUpperCase(), role: 'MANAGER' } });
  check('Owner tambah Manager (email beda huruf) → 201', addManager.status === 201 && addManager.body?.data?.role === 'MANAGER', `status ${addManager.status}`);
  const addMember = await call('POST', `/projects/${projectId}/members`, { ...as(manager), body: { email: member.email, role: 'MEMBER' } });
  check('Manager tambah Member → 201', addMember.status === 201, `status ${addMember.status}`);
  const dupAdd = await call('POST', `/projects/${projectId}/members`, { ...as(owner), body: { email: member.email, role: 'MEMBER' } });
  check('anggota yang sama → 409', dupAdd.status === 409, `status ${dupAdd.status}`);
  const grantOwner = await call('POST', `/projects/${projectId}/members`, { ...as(manager), body: { email: outsider.email, role: 'OWNER' } });
  check('Manager memberi role OWNER → 403', grantOwner.status === 403, `status ${grantOwner.status}`);
  const unknown = await call('POST', `/projects/${projectId}/members`, { ...as(owner), body: { email: 'hantu@example.com', role: 'MEMBER' } });
  check('email tidak terdaftar → 404', unknown.status === 404, `status ${unknown.status}`);
  const badRole = await call('POST', `/projects/${projectId}/members`, { ...as(owner), body: { email: outsider.email, role: 'BOSS' } });
  check('role tidak valid → 400', badRole.status === 400, `status ${badRole.status}`);
  const memberAdds = await call('POST', `/projects/${projectId}/members`, { ...as(member), body: { email: outsider.email, role: 'VIEWER' } });
  check('Member menambah anggota → 403', memberAdds.status === 403, `status ${memberAdds.status}`);
  const members = await call('GET', `/projects/${projectId}/members`, as(member));
  check('Member melihat daftar: 3 anggota, urut Owner > Manager > Member', members.body?.data?.map((m) => m.role).join() === 'OWNER,MANAGER,MEMBER', members.body?.data?.map((m) => m.role).join());
  check('daftar anggota tidak membocorkan hash password', !JSON.stringify(members.body).includes('passwordHash'));

  section('Hak akses per role');
  const memberEdits = await call('PATCH', `/projects/${projectId}`, { ...as(member), body: { name: 'Diubah Member' } });
  check('Member ubah proyek → 403', memberEdits.status === 403, `status ${memberEdits.status}`);
  const managerEdits = await call('PATCH', `/projects/${projectId}`, { ...as(manager), body: { name: 'Nama Baru', description: null, targetEndDate: '2027-06-30' } });
  check('Manager ubah proyek → 200, deskripsi dikosongkan', managerEdits.status === 200 && managerEdits.body?.data?.name === 'Nama Baru' && managerEdits.body?.data?.description === null, `status ${managerEdits.status}`);
  check('tanggal lain tidak ikut berubah', managerEdits.body?.data?.startDate === '2026-12-20' && managerEdits.body?.data?.targetEndDate === '2027-06-30');
  const emptyPatch = await call('PATCH', `/projects/${projectId}`, { ...as(owner), body: {} });
  check('ubah tanpa field → 400', emptyPatch.status === 400, `status ${emptyPatch.status}`);
  const nullName = await call('PATCH', `/projects/${projectId}`, { ...as(owner), body: { name: null } });
  check('nama diubah menjadi null → 400', nullName.status === 400, `status ${nullName.status}`);
  const clash = await call('PATCH', `/projects/${projectId}`, { ...as(owner), body: { startDate: '2027-12-01' } });
  check('tanggal mulai setelah target selesai (gabungan data lama) → 400', clash.status === 400, `status ${clash.status}`);
  const managerStatus = await call('PATCH', `/projects/${projectId}/status`, { ...as(manager), body: { status: 'ACTIVE' } });
  check('Manager ubah status → 403', managerStatus.status === 403, `status ${managerStatus.status}`);
  const ownerStatus = await call('PATCH', `/projects/${projectId}/status`, { ...as(owner), body: { status: 'ACTIVE' } });
  check('Owner ubah status ke ACTIVE → 200', ownerStatus.status === 200 && ownerStatus.body?.data?.status === 'ACTIVE', `status ${ownerStatus.status}`);
  const statusArchived = await call('PATCH', `/projects/${projectId}/status`, { ...as(owner), body: { status: 'ARCHIVED' } });
  check('status ARCHIVED lewat endpoint status → 400', statusArchived.status === 400, `status ${statusArchived.status}`);

  section('Ubah role & jaga Owner terakhir');
  const toViewer = await call('PATCH', `/projects/${projectId}/members/${member.id}`, { ...as(owner), body: { role: 'VIEWER' } });
  check('Owner ubah Member → VIEWER → 200', toViewer.status === 200 && toViewer.body?.data?.role === 'VIEWER', `status ${toViewer.status}`);
  const viewerEdits = await call('PATCH', `/projects/${projectId}`, { ...as(member), body: { name: 'Viewer Ubah' } });
  check('Viewer ubah proyek → 403', viewerEdits.status === 403);
  check('Viewer tetap bisa membaca → 200', (await call('GET', `/projects/${projectId}`, as(member))).status === 200);
  const managerChangesRole = await call('PATCH', `/projects/${projectId}/members/${member.id}`, { ...as(manager), body: { role: 'MEMBER' } });
  check('Manager ubah role → 403', managerChangesRole.status === 403, `status ${managerChangesRole.status}`);
  const selfDemote = await call('PATCH', `/projects/${projectId}/members/${owner.id}`, { ...as(owner), body: { role: 'MANAGER' } });
  check('Owner terakhir menurunkan diri → 422 LAST_OWNER_REQUIRED', selfDemote.status === 422 && errCode(selfDemote) === 'LAST_OWNER_REQUIRED', `status ${selfDemote.status}`);
  const promote = await call('PATCH', `/projects/${projectId}/members/${manager.id}`, { ...as(owner), body: { role: 'OWNER' } });
  check('Owner angkat Manager jadi co-Owner → 200', promote.status === 200 && promote.body?.data?.role === 'OWNER', `status ${promote.status}`);
  const selfDemote2 = await call('PATCH', `/projects/${projectId}/members/${owner.id}`, { ...as(owner), body: { role: 'MANAGER' } });
  check('setelah ada 2 Owner, menurunkan diri → 200', selfDemote2.status === 200, `status ${selfDemote2.status}`);
  const nonMemberRole = await call('PATCH', `/projects/${projectId}/members/${outsider.id}`, { ...as(manager), body: { role: 'MEMBER' } });
  check('ubah role non-anggota → 404', nonMemberRole.status === 404, `status ${nonMemberRole.status}`);
  check('userId bukan UUID → 400', (await call('PATCH', `/projects/${projectId}/members/abc`, { ...as(manager), body: { role: 'MEMBER' } })).status === 400);

  // Setelah penukaran di atas, peran berubah. Nama baru supaya tidak membingungkan:
  //   coOwner      = pengguna 'manager' yang sekarang OWNER
  //   demotedOwner = pengguna 'owner' yang sekarang MANAGER
  const coOwner = manager;
  const demotedOwner = owner;

  section('Keluarkan anggota & keluar sendiri');
  const mgrRemovesOwner = await call('DELETE', `/projects/${projectId}/members/${coOwner.id}`, as(demotedOwner));
  check('Manager mengeluarkan Owner → 403', mgrRemovesOwner.status === 403, `status ${mgrRemovesOwner.status}`);
  const lastOwnerLeaves = await call('POST', `/projects/${projectId}/leave`, as(coOwner));
  check('Owner terakhir keluar → 422 LAST_OWNER_REQUIRED', lastOwnerLeaves.status === 422 && errCode(lastOwnerLeaves) === 'LAST_OWNER_REQUIRED', `status ${lastOwnerLeaves.status}`);
  const removeViewer = await call('DELETE', `/projects/${projectId}/members/${member.id}`, as(demotedOwner));
  check('Manager mengeluarkan Viewer → 200', removeViewer.status === 200, `status ${removeViewer.status}`);
  check('anggota yang dikeluarkan tidak bisa lagi mengakses → 403', (await call('GET', `/projects/${projectId}`, as(member))).status === 403);
  const removeAgain = await call('DELETE', `/projects/${projectId}/members/${member.id}`, as(demotedOwner));
  check('mengeluarkan anggota yang sudah keluar → 404', removeAgain.status === 404, `status ${removeAgain.status}`);
  const rejoin = await call('POST', `/projects/${projectId}/members`, { ...as(coOwner), body: { email: member.email, role: 'MEMBER' } });
  check('anggota lama ditambahkan kembali → 201', rejoin.status === 201 && rejoin.body?.data?.role === 'MEMBER', `status ${rejoin.status}`);
  const leave = await call('POST', `/projects/${projectId}/leave`, as(member));
  check('Member keluar sendiri → 200', leave.status === 200, `status ${leave.status}`);
  check('setelah keluar → 403', (await call('GET', `/projects/${projectId}`, as(member))).status === 403);
  const finalMembers = await call('GET', `/projects/${projectId}/members`, as(coOwner));
  check('daftar akhir: 2 anggota aktif', finalMembers.body?.data?.length === 2, JSON.stringify(finalMembers.body?.data?.map((m) => m.role)));

  section('Selesaikan, arsipkan, pulihkan');
  const complete = await call('PATCH', `/projects/${projectId}/status`, { ...as(coOwner), body: { status: 'COMPLETED' } });
  check('selesaikan proyek tanpa tugas terbuka → 200', complete.status === 200 && complete.body?.data?.status === 'COMPLETED', `status ${complete.status}`);
  check('Owner dapat membuka kembali (ACTIVE)', (await call('PATCH', `/projects/${projectId}/status`, { ...as(coOwner), body: { status: 'ACTIVE' } })).status === 200);
  const mgrArchives = await call('POST', `/projects/${projectId}/archive`, as(demotedOwner));
  check('Manager mengarsipkan → 403', mgrArchives.status === 403, `status ${mgrArchives.status}`);
  const archive = await call('POST', `/projects/${projectId}/archive`, as(coOwner));
  check('Owner mengarsipkan → 200, status ARCHIVED', archive.status === 200 && archive.body?.data?.status === 'ARCHIVED', `status ${archive.status}`);
  check('arsip: hilang dari daftar bawaan', !(await call('GET', '/projects', as(coOwner))).body?.data?.some((x) => x.id === projectId));
  check('arsip: muncul di ?archived=true', (await call('GET', '/projects?archived=true', as(coOwner))).body?.data?.some((x) => x.id === projectId));
  check('arsip: detail masih bisa dibaca → 200', (await call('GET', `/projects/${projectId}`, as(coOwner))).status === 200);
  const editArchived = await call('PATCH', `/projects/${projectId}`, { ...as(coOwner), body: { name: 'Ubah Arsip' } });
  check('arsip: ubah proyek → 422 PROJECT_ARCHIVED', editArchived.status === 422 && errCode(editArchived) === 'PROJECT_ARCHIVED', `status ${editArchived.status}`);
  const addArchived = await call('POST', `/projects/${projectId}/members`, { ...as(coOwner), body: { email: outsider.email, role: 'MEMBER' } });
  check('arsip: tambah anggota → 422 PROJECT_ARCHIVED', addArchived.status === 422 && errCode(addArchived) === 'PROJECT_ARCHIVED', `status ${addArchived.status}`);
  const archiveAgain = await call('POST', `/projects/${projectId}/archive`, as(coOwner));
  check('arsip ulang → 422', archiveAgain.status === 422, `status ${archiveAgain.status}`);
  const restore = await call('POST', `/projects/${projectId}/restore`, as(coOwner));
  check('restore → 200, kembali ke ACTIVE (status sebelum arsip)', restore.status === 200 && restore.body?.data?.status === 'ACTIVE', `status ${restore.status} ${restore.body?.data?.status}`);
  check('restore proyek yang tidak diarsipkan → 422', (await call('POST', `/projects/${projectId}/restore`, as(coOwner))).status === 422);
  check('setelah restore tampil di daftar lagi', (await call('GET', '/projects', as(coOwner))).body?.data?.some((x) => x.id === projectId));

  finish();
}

main().catch(fatal);