const express = require('express');
const { requireLogin } = require('../middleware');
const { toId, Form } = require('../validate');
const { notFound } = require('../app-helpers');

const router = express.Router();
router.use('/categories', requireLogin);

const readCategory = (body) => new Form(body).text('CategoryName', 'ชื่อหมวดหมู่', { max: 50 });

router.get('/categories', async (req, res) => {
  const [categories] = await req.app.locals.pool.query(`
    SELECT c.*, COUNT(b.BookID) AS BookCount
    FROM Category c
    LEFT JOIN Book b ON b.CategoryID = c.CategoryID
    GROUP BY c.CategoryID
    ORDER BY c.CategoryID`);
  res.render('categories', { categories });
});

router.get('/categories/add', (req, res) => {
  res.render('category-form', { action: 'add', category: {} });
});

router.post('/categories/add', async (req, res) => {
  const form = readCategory(req.body);
  if (!form.ok) {
    return res.status(400).render('category-form', { action: 'add', category: form.values, errors: form.errors });
  }
  await req.app.locals.pool.query('INSERT INTO Category SET ?', [form.values]);
  req.flash('success', 'เพิ่มหมวดหมู่แล้ว');
  res.redirect('/categories');
});

router.get('/categories/edit/:id', async (req, res) => {
  const [[category]] = await req.app.locals.pool.query('SELECT * FROM Category WHERE CategoryID = ?', [toId(req.params.id)]);
  if (!category) return notFound(res, 'ไม่พบหมวดหมู่นี้');
  res.render('category-form', { action: 'edit', category });
});

router.post('/categories/edit/:id', async (req, res) => {
  const id = toId(req.params.id);
  const form = readCategory(req.body);
  if (!form.ok) {
    return res.status(400).render('category-form', {
      action: 'edit', category: { ...form.values, CategoryID: id }, errors: form.errors,
    });
  }
  const [r] = await req.app.locals.pool.query('UPDATE Category SET ? WHERE CategoryID = ?', [form.values, id]);
  if (!r.affectedRows) return notFound(res, 'ไม่พบหมวดหมู่นี้');
  req.flash('success', 'บันทึกหมวดหมู่แล้ว');
  res.redirect('/categories');
});

router.post('/categories/delete/:id', async (req, res) => {
  // Books in this category stay, with no category (ON DELETE SET NULL).
  const [r] = await req.app.locals.pool.query('DELETE FROM Category WHERE CategoryID = ?', [toId(req.params.id)]);
  req.flash(r.affectedRows ? 'success' : 'error', r.affectedRows ? 'ลบหมวดหมู่แล้ว' : 'ไม่พบหมวดหมู่นี้');
  res.redirect('/categories');
});

router.get('/categories/:id', async (req, res) => {
  const { pool } = req.app.locals;
  const id = toId(req.params.id);
  const [[category]] = await pool.query('SELECT * FROM Category WHERE CategoryID = ?', [id]);
  if (!category) return notFound(res, 'ไม่พบหมวดหมู่นี้');
  const [books] = await pool.query('SELECT * FROM Book WHERE CategoryID = ? ORDER BY BookID', [id]);
  res.render('category-books', { category, books });
});

module.exports = router;
