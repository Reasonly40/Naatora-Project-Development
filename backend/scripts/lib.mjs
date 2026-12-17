// Fungsi bantu bersama untuk skrip uji asap.

export const BASE = process.env.API_URL ?? 'http://localhost:3000/api/v1';
export const COOKIE_NAME = 'naatora_rt';

let passed = 0;
let failed = 0;

export function check(name, condition, detail = '') {
  if (condition) {
    passed++;
    console.log(`  ✔ ${name}`);
  } else {
    failed++;
    console.log(`  ✖ ${name}${detail ? `  →  ${detail}` : ''}`);
  }
}

export function section(title) {
  console.log(`\n${title}`);
}

/** Mengirim request. Mengembalikan { status, body, setCookie, cookie }. */
export async function call(method, path, { body, token, cookie } = {}) {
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

export const errCode = (r) => r.body?.error?.code;

/** Daftarkan pengguna baru lalu login. Mengembalikan { id, email, token }. */
export async function registerAndLogin(label, password = 'Rahasia123') {
  const email = `smoke+${label}${Date.now()}@example.com`;
  const reg = await call('POST', '/auth/register', { body: { name: `Smoke ${label}`, email, password } });
  if (reg.status !== 201) throw new Error(`register ${label} gagal (status ${reg.status}). Jika 429, tunggu 1 menit.`);
  const login = await call('POST', '/auth/login', { body: { email, password } });
  if (login.status !== 200) throw new Error(`login ${label} gagal (status ${login.status})`);
  return { id: reg.body.data.id, email, token: login.body.data.accessToken };
}

export async function assertServerUp() {
  try {
    const health = await call('GET', '/health');
    if (health.status === 200) return;
  } catch {
    /* jatuh ke pesan di bawah */
  }
  console.log('Server tidak merespons. Jalankan "npm run start:dev" di terminal lain dulu.');
  process.exit(1);
}

export function finish() {
  console.log(`\nHasil: ${passed} lulus, ${failed} gagal`);
  process.exit(failed === 0 ? 0 : 1);
}

export function fatal(e) {
  console.error('\nSkrip berhenti karena error:', e.message);
  process.exit(1);
}