// Uji asap (smoke test) alur Auth & User terhadap server yang SEDANG BERJALAN.
// Jalankan: npm run smoke   (server harus hidup: npm run start:dev di terminal lain)
// Opsional: npm run smoke -- --rate-limit   (uji batas laju; login diblokir ±1 menit setelahnya)

const BASE = process.env.API_URL ?? 'http://localhost:3000/api/v1';
const COOKIE_NAME = 'naatora_rt';
const email = `smoke+${Date.now()}@example.com`;
const PASS_OLD = 'Rahasia123';
const PASS_NEW = 'BaruBaru789';

let passed = 0;
let failed = 0;

function check(name, condition, detail = '') {
  if (condition) {
    passed++;
    console.log(`  ✔ ${name}`);
  } else {
    failed++;
    console.log(`  ✖ ${name}${detail ? `  →  ${detail}` : ''}`);
  }
}

/** Mengirim request. Mengembalikan { status, body, cookie } dengan cookie = nilai naatora_rt (jika di-set). */
async function call(method, path, { body, token, cookie } = {}) {
  const headers = {};
  // Fastify menolak (400) permintaan berheader JSON yang bodynya kosong, jadi header hanya dikirim jika ada body.
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (token) headers.Authorization = `Bearer ${token}`;
  if (cookie) headers.Cookie = `${COOKIE_NAME}=${cookie}`;

  const res = await fetch(`${BASE}${path}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });

  const setCookie = res.headers.getSetCookie().find((c) => c.startsWith(`${COOKIE_NAME}=`));
  return {
    status: res.status,
    body: await res.json().catch(() => null),
    setCookie,
    cookie: setCookie ? setCookie.split(';')[0].slice(COOKIE_NAME.length + 1) : undefined,
  };
}

const errCode = (r) => r.body?.error?.code;

async function main() {
  console.log(`Menguji ${BASE}\nEmail uji: ${email}\n`);

  console.log('Health');
  const health = await call('GET', '/health');
  check('GET /health tanpa login → 200', health.status === 200, `status ${health.status}`);
  if (health.status !== 200) {
    console.log('\nServer tidak merespons. Jalankan "npm run start:dev" di terminal lain dulu.');
    process.exit(1);
  }

  console.log('\nRegister');
  const reg = await call('POST', '/auth/register', { body: { name: 'Smoke Test', email, password: PASS_OLD } });
  check('register → 201', reg.status === 201, `status ${reg.status}`);
  check('respons TIDAK memuat password/hash', !JSON.stringify(reg.body).toLowerCase().includes('password'));
  const dup = await call('POST', '/auth/register', { body: { name: 'Smoke Test', email: email.toUpperCase(), password: PASS_OLD } });
  check('email sama (beda huruf) → 409', dup.status === 409, `status ${dup.status}`);
  const bad = await call('POST', '/auth/register', { body: { name: 'B', email: 'bukan-email', password: 'abc', isAdmin: true } });
  check('input buruk + field asing → 400 VALIDATION_ERROR', bad.status === 400 && errCode(bad) === 'VALIDATION_ERROR', `status ${bad.status}`);

  console.log('\nLogin');
  const wrong = await call('POST', '/auth/login', { body: { email, password: 'salah' } });
  check('password salah → 401 INVALID_CREDENTIALS', wrong.status === 401 && errCode(wrong) === 'INVALID_CREDENTIALS');
  const login = await call('POST', '/auth/login', { body: { email, password: PASS_OLD } });
  check('login benar → 200 + accessToken', login.status === 200 && !!login.body?.data?.accessToken, `status ${login.status}`);
  check('cookie refresh: HttpOnly dan Path=/api/v1/auth', !!login.setCookie?.includes('HttpOnly') && !!login.setCookie?.includes('Path=/api/v1/auth'), login.setCookie);
  const token1 = login.body?.data?.accessToken;
  const cookie1 = login.cookie;

  console.log('\nAkses terproteksi');
  check('GET /users/me tanpa token → 401', (await call('GET', '/users/me')).status === 401);
  check('GET /users/me token palsu → 401', (await call('GET', '/users/me', { token: 'abc.def.ghi' })).status === 401);
  const me = await call('GET', '/users/me', { token: token1 });
  check('GET /users/me dengan token → 200 + email benar', me.status === 200 && me.body?.data?.email === email, `status ${me.status}`);
  const upd = await call('PATCH', '/users/me', { token: token1, body: { name: 'Nama Baru' } });
  check('PATCH /users/me → nama berubah', upd.status === 200 && upd.body?.data?.name === 'Nama Baru');

  console.log('\nRotasi refresh token');
  const ref1 = await call('POST', '/auth/refresh', { cookie: cookie1 });
  check('refresh → 200 + accessToken baru', ref1.status === 200 && !!ref1.body?.data?.accessToken, `status ${ref1.status}`);
  check('cookie berganti (rotasi)', !!ref1.cookie && ref1.cookie !== cookie1);
  const reuse = await call('POST', '/auth/refresh', { cookie: cookie1 });
  check('token LAMA dipakai ulang → 401', reuse.status === 401, `status ${reuse.status}`);
  const afterReuse = await call('POST', '/auth/refresh', { cookie: ref1.cookie });
  check('token BARU ikut dicabut (deteksi pencurian) → 401', afterReuse.status === 401, `status ${afterReuse.status}`);
  check('refresh tanpa cookie → 401', (await call('POST', '/auth/refresh')).status === 401);

  console.log('\nGanti password');
  const login2 = await call('POST', '/auth/login', { body: { email, password: PASS_OLD } });
  const token2 = login2.body?.data?.accessToken;
  const wrongCur = await call('PATCH', '/users/me/password', { token: token2, body: { currentPassword: 'salah', newPassword: PASS_NEW } });
  check('password lama salah → 422 INVALID_CURRENT_PASSWORD', wrongCur.status === 422 && errCode(wrongCur) === 'INVALID_CURRENT_PASSWORD', `status ${wrongCur.status}`);
  const same = await call('PATCH', '/users/me/password', { token: token2, body: { currentPassword: PASS_OLD, newPassword: PASS_OLD } });
  check('password baru sama → 422 PASSWORD_UNCHANGED', same.status === 422 && errCode(same) === 'PASSWORD_UNCHANGED', `status ${same.status}`);
  const change = await call('PATCH', '/users/me/password', { token: token2, body: { currentPassword: PASS_OLD, newPassword: PASS_NEW } });
  check('ganti password → 200', change.status === 200, `status ${change.status}`);
  check('refresh token lama dicabut → 401', (await call('POST', '/auth/refresh', { cookie: login2.cookie })).status === 401);
  check('login password lama → 401', (await call('POST', '/auth/login', { body: { email, password: PASS_OLD } })).status === 401);
  const login3 = await call('POST', '/auth/login', { body: { email, password: PASS_NEW } });
  check('login password baru → 200', login3.status === 200, `status ${login3.status}`);

  console.log('\nLogout');
  const out = await call('POST', '/auth/logout', { cookie: login3.cookie });
  check('logout → 200', out.status === 200, `status ${out.status}`);
  check('refresh setelah logout → 401', (await call('POST', '/auth/refresh', { cookie: login3.cookie })).status === 401);
  check('logout tanpa cookie tetap 200', (await call('POST', '/auth/logout')).status === 200);

  if (process.argv.includes('--rate-limit')) {
    console.log('\nRate limit (login diblokir ±1 menit setelah ini)');
    const codes = [];
    for (let i = 0; i < 12; i++) {
      codes.push((await call('POST', '/auth/login', { body: { email: 'x@example.com', password: 'salah' } })).status);
    }
    check('percobaan berlebih → 429', codes.includes(429), codes.join(' '));
  }

  console.log(`\nHasil: ${passed} lulus, ${failed} gagal`);
  process.exit(failed === 0 ? 0 : 1);
}

main().catch((e) => {
  console.error('\nSkrip berhenti karena error:', e.message);
  process.exit(1);
});