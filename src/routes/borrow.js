const express = require('express');
const { requireLogin } = require('../middleware');
const { withTransaction } = require('../db');
const { toId, Form } = require('../validate');
const { addDays, daysBetween, daysLate } = require('../dates');
const { notFound } = require('../app-helpers');

const router = express.Router();
router.use('/borrow', requireLogin);

const AVAILABLE = 'ว่าง';
const BORROWED = 'ถูกยืม';

const LOAN_SQL = `
  SELECT t.*, m.FullName, b.BookName
  FROM BorrowTransaction t
  JOIN Member m ON m.MemberID = t.MemberID
  JOIN BookCopy c ON c.CopyID = t.CopyID
  JOIN Book b ON b.BookID = c.BookID`;

async function borrowPage(req, res, { status = 200, errors = [], values } = {}) {
  const { pool, config } = req.app.locals;
  const today = req.app.locals.today();
  const [members] = await pool.query('SELECT MemberID, FullName FROM Member ORDER BY FullName');
  const [copies] = await pool.query(`
    SELECT c.CopyID, c.ShelfLocation, b.BookName
    FROM BookCopy c JOIN Book b ON b.BookID = c.BookID
    WHERE c.BookStatus = ? ORDER BY b.BookName, c.CopyID`, [AVAILABLE]);
  const [open] = await pool.query(`${LOAN_SQL} WHERE t.ReturnDate IS NULL ORDER BY t.DueDate, t.TransactionID`);
  const loans = open.map((t) => {
    const late = daysLate(t.DueDate, today);
    return { ...t, daysLate: late, fineSoFar: late * config.finePerDay };
  });
  res.status(status).render('borrow', {
    members, copies, loans, errors, finePerDay: config.finePerDay,
    values: values || { BorrowDate: today, DueDate: addDays(today, config.loanDays) },
  });
}

router.get('/borrow', (req, res) => borrowPage(req, res));

router.post('/borrow', async (req, res) => {
  const { pool } = req.app.locals;
  const form = new Form(req.body).date('BorrowDate', 'วันที่ยืม').date('DueDate', 'วันครบกำหนดคืน');
  const memberId = toId(req.body.MemberID);
  const copyId = toId(req.body.CopyID);
  if (!memberId) form.errors.push('กรุณาเลือกสมาชิก');
  if (!copyId) form.errors.push('กรุณาเลือกหนังสือ');
  if (form.ok && daysBetween(form.values.BorrowDate, form.values.DueDate) < 0) {
    form.errors.push('วันครบกำหนดคืนต้องไม่ก่อนวันที่ยืม');
  }
  const values = { ...form.values, MemberID: memberId, CopyID: copyId };
  if (!form.ok) return borrowPage(req, res, { status: 400, errors: form.errors, values });

  const problem = await withTransaction(pool, async (conn) => {
    const [[member]] = await conn.query('SELECT MemberID FROM Member WHERE MemberID = ?', [memberId]);
    if (!member) return 'ไม่พบสมาชิกคนนี้';
    // Lock the copy row so two staff cannot lend the same copy at once.
    const [[copy]] = await conn.query('SELECT BookStatus FROM BookCopy WHERE CopyID = ? FOR UPDATE', [copyId]);
    if (!copy) return 'ไม่พบหนังสือเล่มนี้';
    if (copy.BookStatus !== AVAILABLE) return 'หนังสือเล่มนี้ถูกยืมไปแล้ว';
    await conn.query(
      'INSERT INTO BorrowTransaction (MemberID, CopyID, BorrowDate, DueDate, Fine) VALUES (?, ?, ?, ?, 0)',
      [memberId, copyId, form.values.BorrowDate, form.values.DueDate]);
    await conn.query('UPDATE BookCopy SET BookStatus = ? WHERE CopyID = ?', [BORROWED, copyId]);
    return null;
  });
  if (problem) return borrowPage(req, res, { status: 409, errors: [problem], values });

  req.flash('success', 'บันทึกการยืมแล้ว');
  res.redirect('/borrow');
});

router.post('/borrow/return/:id', async (req, res) => {
  const { pool, config } = req.app.locals;
  const id = toId(req.params.id);
  const today = req.app.locals.today();

  const result = await withTransaction(pool, async (conn) => {
    const [[loan]] = await conn.query('SELECT * FROM BorrowTransaction WHERE TransactionID = ? FOR UPDATE', [id]);
    if (!loan) return { missing: true };
    if (loan.ReturnDate) return { already: true };
    const fine = daysLate(loan.DueDate, today) * config.finePerDay;
    await conn.query('UPDATE BorrowTransaction SET ReturnDate = ?, Fine = ? WHERE TransactionID = ?', [today, fine, id]);
    await conn.query('UPDATE BookCopy SET BookStatus = ? WHERE CopyID = ?', [AVAILABLE, loan.CopyID]);
    return { fine };
  });

  if (result.missing) return notFound(res, 'ไม่พบรายการยืมนี้');
  if (result.already) req.flash('error', 'รายการนี้คืนไปแล้ว');
  else req.flash('success', result.fine > 0 ? `คืนหนังสือแล้ว · ค่าปรับ ${result.fine} บาท` : 'คืนหนังสือแล้ว');
  res.redirect('/borrow');
});

router.get('/borrow/history', async (req, res) => {
  const [rows] = await req.app.locals.pool.query(`${LOAN_SQL} ORDER BY t.TransactionID DESC`);
  const today = req.app.locals.today();
  const history = rows.map((t) => ({ ...t, daysLate: daysLate(t.DueDate, t.ReturnDate || today) }));
  res.render('borrow-history', { history });
});

module.exports = router;
