const fs = require('fs');
const path = require('path');
const mysql = require('mysql2/promise');
const { createDB } = require('mysql-memory-server');
const { createPool } = require('../src/db');
const { createApp } = require('../src/app');

const SQL = fs.readFileSync(path.join(__dirname, '..', 'library.sql'), 'utf8');

/**
 * Starts a throwaway MySQL server and the app on a random port.
 * `clock.now` controls what "today" is for the app.
 */
async function startTestApp() {
  const db = await createDB({ logLevel: 'ERROR' });
  const admin = await mysql.createConnection({
    host: '127.0.0.1', port: db.port, user: db.username, multipleStatements: true,
  });
  const resetData = () => admin.query(SQL);
  await resetData();

  const config = {
    port: 0,
    db: { host: '127.0.0.1', port: db.port, user: db.username, password: '', database: 'librarydb' },
    sessionSecret: 'test-secret',
    admin: { username: 'admin', password: '1234' },
    timeZone: 'Asia/Bangkok',
    loanDays: 14,
    finePerDay: 5,
    production: false,
  };
  const pool = createPool(config.db);
  const clock = { now: new Date('2026-01-10T03:00:00Z') }; // 10:00 in Bangkok
  const app = createApp({ pool, config, now: () => clock.now });
  const server = await new Promise((resolve) => {
    const s = app.listen(0, () => resolve(s));
  });
  const base = `http://127.0.0.1:${server.address().port}`;

  return {
    base, pool, clock, resetData,
    async stop() {
      await new Promise((r) => server.close(r));
      await pool.end();
      await admin.end();
      await db.stop();
    },
  };
}

/** Browser-like client: keeps the session cookie and the CSRF token. */
class Client {
  constructor(base) {
    this.base = base;
    this.cookie = '';
    this.csrf = null;
  }

  async request(method, url, form) {
    const headers = {};
    if (this.cookie) headers.cookie = this.cookie;
    let body;
    if (form) {
      headers['content-type'] = 'application/x-www-form-urlencoded';
      const params = new URLSearchParams();
      for (const [k, v] of Object.entries(form)) {
        for (const item of [].concat(v)) params.append(k, String(item));
      }
      body = params.toString();
    }
    const res = await fetch(this.base + url, { method, headers, body, redirect: 'manual' });
    const setCookie = res.headers.getSetCookie();
    if (setCookie.length) this.cookie = setCookie.map((c) => c.split(';')[0]).join('; ');
    const text = await res.text();
    const token = text.match(/name="_csrf" value="([^"]+)"/);
    if (token) this.csrf = token[1];
    return { status: res.status, location: res.headers.get('location'), text };
  }

  get(url) {
    return this.request('GET', url);
  }

  /** Posts like a real form: fetches a page first to get a fresh token. */
  async post(url, form = {}, { from = '/home' } = {}) {
    await this.get(from);
    return this.request('POST', url, { _csrf: this.csrf, ...form });
  }

  async login(username = 'admin', password = '1234') {
    await this.get('/');
    return this.request('POST', '/login', { _csrf: this.csrf, username, password });
  }

  /** Follows one redirect and returns the page shown there. */
  async follow(res) {
    return res.location ? this.get(res.location) : res;
  }
}

module.exports = { startTestApp, Client };
