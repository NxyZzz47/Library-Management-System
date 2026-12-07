const express = require('express');
const { requireLogin } = require('../middleware');
const { withTransaction } = require('../db');
const { toId, toIdList, Form, publishYear, text } = require('../validate');
const { notFound } = require('../app-helpers');

const router = express.Router();
router.use(['/books', '/copies'], requireLogin);

const AVAILABLE = 'ว่าง';

async function formOptions(pool) {
  const [categories] = await pool.query('SELECT * FROM Category ORDER BY CategoryName');
  const [authors] = await pool.query('SELECT * FROM Author ORDER BY AuthorName');
  return { categories, authors };
}

/** Checks the book form. Only known fields are kept. */
function readBook(body) {
  const form = new Form(body)
    .text('BookName', 'ชื่อหนังสือ', { max: 100 })
    .text('Publisher', 'สำนักพิมพ์', { max: 100 });
  const year = publishYear(body.PublishYear);
  if (year.error) form.errors.push(year.error);
  form.values.PublishYear = year.year ?? text(body.PublishYear);
  form.values.CategoryID = toId(body.CategoryID);
  if (!form.values.CategoryID) form.errors.push('กรุณาเลือกหมวดหมู่');
  form.authorIds = toIdList(body.AuthorIDs);
  return form;
}

async function saveAuthors(conn, bookId, authorIds) {
  await conn.query('DELETE FROM BookAuthor WHERE BookID = ?', [bookId]);
  if (authorIds.length) {
    await conn.query('INSERT INTO BookAuthor (BookID, AuthorID) VALUES ?', [authorIds.map((a) => [bookId, a])]);
  }
}

router.get('/books', async (req, res) => {
  const [books] = await req.app.locals.pool.query(`
    SELECT b.*, c.CategoryName,
           GROUP_CONCAT(DISTINCT a.AuthorName ORDER BY a.AuthorName SEPARATOR ', ') AS Authors,
           (SELECT COUNT(*) FROM BookCopy bc WHERE bc.BookID = b.BookID) AS CopyCount,
           (SELECT COUNT(*) FROM BookCopy bc WHERE bc.BookID = b.BookID AND bc.BookStatus = ?) AS AvailableCount
    FROM Book b
    LEFT JOIN Category c ON c.CategoryID = b.CategoryID
    LEFT JOIN BookAuthor ba ON ba.BookID = b.BookID
    LEFT JOIN Author a ON a.AuthorID = ba.AuthorID
    GROUP BY b.BookID
    ORDER BY b.BookID`, [AVAILABLE]);
  res.render('books', { books });
});

router.get('/books/add', async (req, res) => {
  const options = await formOptions(req.app.locals.pool);
  res.render('book-form', { action: 'add', book: {}, selectedAuthors: [], initialCopies: 1, ...options });
});

router.post('/books/add', async (req, res) => {
  const { pool } = req.app.locals;
  const form = readBook(req.body);
  const initialCopies = Number.parseInt(req.body.InitialCopies, 10);
  if (!Number.isInteger(initialCopies) || initialCopies < 0 || initialCopies > 50) {
    form.errors.push('จำนวนเล่มต้องอยู่ระหว่าง 0–50');
  }
  if (!form.ok) {
    return res.status(400).render('book-form', {
      action: 'add', book: form.values, selectedAuthors: form.authorIds,
      initialCopies: req.body.InitialCopies, errors: form.errors, ...(await formOptions(pool)),
    });
  }
  const bookId = await withTransaction(pool, async (conn) => {
    const [r] = await conn.query('INSERT INTO Book SET ?', [form.values]);
    await saveAuthors(conn, r.insertId, form.authorIds);
    if (initialCopies > 0) {
      const rows = Array.from({ length: initialCopies }, () => [r.insertId, AVAILABLE]);
      await conn.query('INSERT INTO BookCopy (BookID, BookStatus) VALUES ?', [rows]);
    }
    return r.insertId;
  });
  req.flash('success', `เพิ่มหนังสือ "${form.values.BookName}" แล้ว`);
  res.redirect(`/books/${bookId}/copies`);
});

router.get('/books/edit/:id', async (req, res) => {
  const { pool } = req.app.locals;
  const id = toId(req.params.id);
  const [[book]] = await pool.query('SELECT * FROM Book WHERE BookID = ?', [id]);
  if (!book) return notFound(res, 'ไม่พบหนังสือเล่มนี้');
  const [links] = await pool.query('SELECT AuthorID FROM BookAuthor WHERE BookID = ?', [id]);
  res.render('book-form', {
    action: 'edit', book, selectedAuthors: links.map((l) => l.AuthorID), ...(await formOptions(pool)),
  });
});

router.post('/books/edit/:id', async (req, res) => {
  const { pool } = req.app.locals;
  const id = toId(req.params.id);
  const [[exists]] = await pool.query('SELECT BookID FROM Book WHERE BookID = ?', [id]);
  if (!exists) return notFound(res, 'ไม่พบหนังสือเล่มนี้');
  const form = readBook(req.body);
  if (!form.ok) {
    return res.status(400).render('book-form', {
      action: 'edit', book: { ...form.values, BookID: id }, selectedAuthors: form.authorIds,
      errors: form.errors, ...(await formOptions(pool)),
    });
  }
  await withTransaction(pool, async (conn) => {
    await conn.query('UPDATE Book SET ? WHERE BookID = ?', [form.values, id]);
    await saveAuthors(conn, id, form.authorIds);
  });
  req.flash('success', 'บันทึกข้อมูลหนังสือแล้ว');
  res.redirect('/books');
});

router.post('/books/delete/:id', async (req, res) => {
  const { pool } = req.app.locals;
  const id = toId(req.params.id);
  const [[history]] = await pool.query(
    `SELECT COUNT(*) AS n FROM BorrowTransaction t
     JOIN BookCopy c ON c.CopyID = t.CopyID WHERE c.BookID = ?`, [id]);
  if (history.n > 0) {
    req.flash('error', 'ลบหนังสือเล่มนี้ไม่ได้ เพราะมีประวัติการยืม (เก็บประวัติไว้)');
    return res.redirect('/books');
  }
  const [r] = await pool.query('DELETE FROM Book WHERE BookID = ?', [id]);
  req.flash(r.affectedRows ? 'success' : 'error', r.affectedRows ? 'ลบหนังสือแล้ว' : 'ไม่พบหนังสือเล่มนี้');
  res.redirect('/books');
});

// ---------- Copies (สำเนา) ----------

router.get('/books/:id/copies', async (req, res) => {
  const { pool } = req.app.locals;
  const id = toId(req.params.id);
  const [[book]] = await pool.query('SELECT * FROM Book WHERE BookID = ?', [id]);
  if (!book) return notFound(res, 'ไม่พบหนังสือเล่มนี้');
  const [copies] = await pool.query(
    `SELECT c.*, (SELECT COUNT(*) FROM BorrowTransaction t WHERE t.CopyID = c.CopyID) AS BorrowCount
     FROM BookCopy c WHERE c.BookID = ? ORDER BY c.CopyID`, [id]);
  res.render('book-copies', { book, copies });
});

router.post('/books/:id/copies', async (req, res) => {
  const { pool } = req.app.locals;
  const id = toId(req.params.id);
  const [[book]] = await pool.query('SELECT BookID FROM Book WHERE BookID = ?', [id]);
  if (!book) return notFound(res, 'ไม่พบหนังสือเล่มนี้');
  const form = new Form(req.body).text('ShelfLocation', 'ตำแหน่งชั้นวาง', { max: 50, required: false });
  if (!form.ok) {
    req.flash('error', form.errors.join(' · '));
  } else {
    await pool.query('INSERT INTO BookCopy (BookID, BookStatus, ShelfLocation) VALUES (?, ?, ?)',
      [id, AVAILABLE, form.values.ShelfLocation]);
    req.flash('success', 'เพิ่มสำเนาแล้ว');
  }
  res.redirect(`/books/${id}/copies`);
});

router.post('/copies/delete/:copyId', async (req, res) => {
  const { pool } = req.app.locals;
  const copyId = toId(req.params.copyId);
  const [[copy]] = await pool.query('SELECT * FROM BookCopy WHERE CopyID = ?', [copyId]);
  if (!copy) return notFound(res, 'ไม่พบสำเนานี้');
  const [[history]] = await pool.query('SELECT COUNT(*) AS n FROM BorrowTransaction WHERE CopyID = ?', [copyId]);
  if (history.n > 0) {
    req.flash('error', 'ลบสำเนานี้ไม่ได้ เพราะมีประวัติการยืม');
  } else {
    await pool.query('DELETE FROM BookCopy WHERE CopyID = ?', [copyId]);
    req.flash('success', 'ลบสำเนาแล้ว');
  }
  res.redirect(`/books/${copy.BookID}/copies`);
});

module.exports = router;
