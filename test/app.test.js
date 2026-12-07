const { test, before, after, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const { startTestApp, Client } = require('./helpers');

let t;
let client;

before(async () => {
  t = await startTestApp();
});
after(async () => {
  await t?.stop();
});
beforeEach(async () => {
  await t.resetData();
  t.clock.now = new Date('2026-01-10T03:00:00Z');
  client = new Client(t.base);
  await client.login();
});

const one = async (sql, params) => (await t.pool.query(sql, params))[0][0];

// ---------- Login and security ----------

test('pages need login', async () => {
  const guest = new Client(t.base);
  for (const url of ['/home', '/books', '/members', '/borrow', '/authors', '/categories']) {
    const res = await guest.get(url);
    assert.equal(res.status, 302, url);
    assert.equal(res.location, '/', url);
  }
});

test('wrong password is refused; right one logs in', async () => {
  const guest = new Client(t.base);
  const bad = await guest.login('admin', 'nope');
  assert.equal(bad.status, 401);
  assert.match(bad.text, /ชื่อผู้ใช้หรือรหัสผ่านไม่ถูกต้อง/);

  const good = await guest.login();
  assert.equal(good.location, '/home');
  assert.equal((await guest.get('/home')).status, 200);
});

test('POST without the CSRF token is refused', async () => {
  const res = await client.request('POST', '/members/delete/5', {});
  assert.equal(res.status, 403);
  assert.ok(await one('SELECT * FROM Member WHERE MemberID = 5'));
});

test('delete links are no longer plain GET links', async () => {
  const res = await client.get('/members/delete/5');
  assert.equal(res.status, 404);
  assert.ok(await one('SELECT * FROM Member WHERE MemberID = 5'));
});

test('logout ends the session', async () => {
  await client.post('/logout');
  assert.equal((await client.get('/books')).location, '/');
});

test('login page declares UTF-8', async () => {
  const res = await new Client(t.base).get('/');
  assert.match(res.text, /<meta charset="UTF-8">/);
  assert.match(res.text, /<html lang="th">/);
});

// ---------- Dates ----------

test('dates are shown exactly as stored (no day shift)', async () => {
  const res = await client.get('/members');
  assert.match(res.text, /2023-01-05/);
  assert.doesNotMatch(res.text, /2023-01-04/);
});

test('saving a member without touching the date keeps the date', async () => {
  const before = await one('SELECT * FROM Member WHERE MemberID = 1');
  for (let i = 0; i < 3; i++) {
    await client.post('/members/edit/1', {
      FullName: before.FullName, Address: before.Address, Phone: before.Phone,
      Email: before.Email, RegisterDate: before.RegisterDate,
    });
  }
  const after = await one('SELECT RegisterDate FROM Member WHERE MemberID = 1');
  assert.equal(after.RegisterDate, '2023-01-05');
});

test('"today" follows Bangkok time, not UTC', async () => {
  t.clock.now = new Date('2026-01-09T18:30:00Z'); // 01:30 on 10 Jan in Bangkok
  const res = await client.get('/borrow');
  assert.match(res.text, /name="BorrowDate" value="2026-01-10"/);
  assert.match(res.text, /name="DueDate" value="2026-01-24"/);
});

// ---------- Borrowing and returning ----------

test('borrowing marks the copy as borrowed', async () => {
  const res = await client.post('/borrow', {
    MemberID: 1, CopyID: 1, BorrowDate: '2026-01-10', DueDate: '2026-01-24',
  });
  assert.equal(res.location, '/borrow');
  const loan = await one('SELECT * FROM BorrowTransaction WHERE CopyID = 1 AND ReturnDate IS NULL');
  assert.equal(loan.DueDate, '2026-01-24');
  assert.equal((await one('SELECT BookStatus FROM BookCopy WHERE CopyID = 1')).BookStatus, 'ถูกยืม');
});

test('a copy that is already borrowed cannot be lent again', async () => {
  const form = { MemberID: 1, CopyID: 1, BorrowDate: '2026-01-10', DueDate: '2026-01-24' };
  await client.post('/borrow', form);
  const again = await client.post('/borrow', { ...form, MemberID: 2 });
  assert.equal(again.status, 409);
  assert.match(again.text, /ถูกยืมไปแล้ว/);
  const n = await one('SELECT COUNT(*) AS n FROM BorrowTransaction WHERE CopyID = 1 AND ReturnDate IS NULL');
  assert.equal(n.n, 1);
});

test('due date before borrow date is refused', async () => {
  const res = await client.post('/borrow', {
    MemberID: 1, CopyID: 1, BorrowDate: '2026-01-10', DueDate: '2026-01-09',
  });
  assert.equal(res.status, 400);
  assert.match(res.text, /ต้องไม่ก่อนวันที่ยืม/);
});

test('returning late charges the fine per day', async () => {
  await client.post('/borrow', { MemberID: 1, CopyID: 1, BorrowDate: '2026-01-10', DueDate: '2026-01-24' });
  const { TransactionID: id } = await one('SELECT TransactionID FROM BorrowTransaction WHERE CopyID = 1 AND ReturnDate IS NULL');

  t.clock.now = new Date('2026-01-27T03:00:00Z'); // 3 days late
  const res = await client.follow(await client.post(`/borrow/return/${id}`));
  assert.match(res.text, /ค่าปรับ 15 บาท/);

  const loan = await one('SELECT * FROM BorrowTransaction WHERE TransactionID = ?', [id]);
  assert.equal(loan.ReturnDate, '2026-01-27');
  assert.equal(loan.Fine, 15);
  assert.equal((await one('SELECT BookStatus FROM BookCopy WHERE CopyID = 1')).BookStatus, 'ว่าง');
});

test('returning twice does not change the record', async () => {
  // Transaction 1 was returned on 2023-05-14 in the sample data.
  const res = await client.follow(await client.post('/borrow/return/1'));
  assert.match(res.text, /คืนไปแล้ว/);
  assert.equal((await one('SELECT ReturnDate FROM BorrowTransaction WHERE TransactionID = 1')).ReturnDate, '2023-05-14');
});

test('returning a loan that does not exist is a 404 and the server keeps running', async () => {
  const res = await client.post('/borrow/return/999');
  assert.equal(res.status, 404);
  assert.equal((await client.get('/home')).status, 200);
});

// ---------- Deleting keeps history ----------

test('a member with borrow history cannot be deleted', async () => {
  const res = await client.follow(await client.post('/members/delete/3'));
  assert.match(res.text, /ลบสมาชิกคนนี้ไม่ได้/);
  assert.ok(await one('SELECT * FROM Member WHERE MemberID = 3'));
  assert.equal((await one('SELECT COUNT(*) AS n FROM BorrowTransaction')).n, 5);
});

test('a member without history can be deleted', async () => {
  await client.post('/members/add', {
    FullName: 'ทดสอบ ลบได้', Address: 'ที่อยู่', Phone: '0800000000',
    Email: 'del@example.com', RegisterDate: '2026-01-10',
  });
  const { MemberID: id } = await one("SELECT MemberID FROM Member WHERE FullName = 'ทดสอบ ลบได้'");
  await client.post(`/members/delete/${id}`);
  assert.equal(await one('SELECT * FROM Member WHERE MemberID = ?', [id]), undefined);
});

test('a book with borrow history cannot be deleted', async () => {
  const res = await client.follow(await client.post('/books/delete/1'));
  assert.match(res.text, /ลบหนังสือเล่มนี้ไม่ได้/);
  assert.ok(await one('SELECT * FROM Book WHERE BookID = 1'));
});

// ---------- Books, copies, authors ----------

test('adding a book saves authors and copies, and ignores unknown fields', async () => {
  const res = await client.post('/books/add', {
    BookName: 'หนังสือใหม่', Publisher: 'สำนักพิมพ์', PublishYear: 2567,
    CategoryID: 2, AuthorIDs: [1, 3], InitialCopies: 2, BookID: 999,
  });
  const book = await one("SELECT * FROM Book WHERE BookName = 'หนังสือใหม่'");
  assert.notEqual(book.BookID, 999);
  assert.equal(book.PublishYear, 2024); // พ.ศ. 2567 → ค.ศ. 2024
  assert.equal(res.location, `/books/${book.BookID}/copies`);

  const authors = (await t.pool.query('SELECT AuthorID FROM BookAuthor WHERE BookID = ? ORDER BY AuthorID', [book.BookID]))[0];
  assert.deepEqual(authors.map((a) => a.AuthorID), [1, 3]);
  assert.equal((await one('SELECT COUNT(*) AS n FROM BookCopy WHERE BookID = ? AND BookStatus = ?', [book.BookID, 'ว่าง'])).n, 2);
});

test('an out-of-range year shows a form error instead of crashing', async () => {
  const res = await client.post('/books/add', {
    BookName: 'ปีผิด', Publisher: 'x', PublishYear: 1500, CategoryID: 1, InitialCopies: 1,
  });
  assert.equal(res.status, 400);
  assert.match(res.text, /ปีพิมพ์ต้องอยู่ระหว่าง/);
  assert.equal((await client.get('/home')).status, 200);
});

test('editing a book replaces its authors', async () => {
  await client.post('/books/edit/2', {
    BookName: 'ระบบฐานข้อมูลเบื้องต้น', Publisher: 'โปรเพรส', PublishYear: 2021, CategoryID: 2, AuthorIDs: 3,
  });
  const authors = (await t.pool.query('SELECT AuthorID FROM BookAuthor WHERE BookID = 2'))[0];
  assert.deepEqual(authors.map((a) => a.AuthorID), [3]);
});

test('copies can be added, and a copy with history cannot be removed', async () => {
  await client.post('/books/5/copies', { ShelfLocation: 'E5-02' });
  const added = await one("SELECT * FROM BookCopy WHERE ShelfLocation = 'E5-02'");
  assert.equal(added.BookStatus, 'ว่าง');

  await client.post(`/copies/delete/${added.CopyID}`);
  assert.equal(await one('SELECT * FROM BookCopy WHERE CopyID = ?', [added.CopyID]), undefined);

  const blocked = await client.follow(await client.post('/copies/delete/1'));
  assert.match(blocked.text, /ลบสำเนานี้ไม่ได้/);
});

test('pages for ids that do not exist show 404', async () => {
  for (const url of ['/books/edit/999', '/members/edit/999', '/authors/books/999', '/categories/999', '/books/999/copies']) {
    assert.equal((await client.get(url)).status, 404, url);
  }
});

test('every list page renders', async () => {
  for (const url of ['/books', '/members', '/borrow', '/borrow/history', '/authors', '/categories', '/categories/1', '/authors/books/1']) {
    assert.equal((await client.get(url)).status, 200, url);
  }
});

test('text from the database is HTML-escaped', async () => {
  await client.post('/authors/add', { AuthorName: '<script>alert(1)</script>' });
  const res = await client.get('/authors');
  assert.doesNotMatch(res.text, /<script>alert\(1\)<\/script>/);
  assert.match(res.text, /&lt;script&gt;/);
});
