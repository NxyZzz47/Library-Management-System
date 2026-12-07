const express = require('express');
const { requireLogin } = require('../middleware');
const { toId, Form } = require('../validate');
const { notFound } = require('../app-helpers');

const router = express.Router();
router.use('/authors', requireLogin);

const readAuthor = (body) => new Form(body).text('AuthorName', 'ชื่อผู้แต่ง', { max: 100 });

router.get('/authors', async (req, res) => {
  const [authors] = await req.app.locals.pool.query(`
    SELECT a.*, COUNT(ba.BookID) AS BookCount
    FROM Author a
    LEFT JOIN BookAuthor ba ON ba.AuthorID = a.AuthorID
    GROUP BY a.AuthorID
    ORDER BY a.AuthorID`);
  res.render('authors', { authors });
});

router.get('/authors/add', (req, res) => {
  res.render('author-form', { action: 'add', author: {} });
});

router.post('/authors/add', async (req, res) => {
  const form = readAuthor(req.body);
  if (!form.ok) {
    return res.status(400).render('author-form', { action: 'add', author: form.values, errors: form.errors });
  }
  await req.app.locals.pool.query('INSERT INTO Author SET ?', [form.values]);
  req.flash('success', 'เพิ่มผู้แต่งแล้ว');
  res.redirect('/authors');
});

router.get('/authors/edit/:id', async (req, res) => {
  const [[author]] = await req.app.locals.pool.query('SELECT * FROM Author WHERE AuthorID = ?', [toId(req.params.id)]);
  if (!author) return notFound(res, 'ไม่พบผู้แต่งคนนี้');
  res.render('author-form', { action: 'edit', author });
});

router.post('/authors/edit/:id', async (req, res) => {
  const { pool } = req.app.locals;
  const id = toId(req.params.id);
  const form = readAuthor(req.body);
  if (!form.ok) {
    return res.status(400).render('author-form', {
      action: 'edit', author: { ...form.values, AuthorID: id }, errors: form.errors,
    });
  }
  const [r] = await pool.query('UPDATE Author SET ? WHERE AuthorID = ?', [form.values, id]);
  if (!r.affectedRows) return notFound(res, 'ไม่พบผู้แต่งคนนี้');
  req.flash('success', 'บันทึกข้อมูลผู้แต่งแล้ว');
  res.redirect('/authors');
});

router.post('/authors/delete/:id', async (req, res) => {
  // BookAuthor links are removed with the author; the books stay.
  const [r] = await req.app.locals.pool.query('DELETE FROM Author WHERE AuthorID = ?', [toId(req.params.id)]);
  req.flash(r.affectedRows ? 'success' : 'error', r.affectedRows ? 'ลบผู้แต่งแล้ว' : 'ไม่พบผู้แต่งคนนี้');
  res.redirect('/authors');
});

router.get('/authors/books/:id', async (req, res) => {
  const { pool } = req.app.locals;
  const id = toId(req.params.id);
  const [[author]] = await pool.query('SELECT * FROM Author WHERE AuthorID = ?', [id]);
  if (!author) return notFound(res, 'ไม่พบผู้แต่งคนนี้');
  const [books] = await pool.query(`
    SELECT b.* FROM BookAuthor ba
    JOIN Book b ON b.BookID = ba.BookID
    WHERE ba.AuthorID = ?
    ORDER BY b.BookID`, [id]);
  res.render('author-books', { author, books });
});

module.exports = router;
