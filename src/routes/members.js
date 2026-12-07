const express = require('express');
const { requireLogin } = require('../middleware');
const { toId, Form } = require('../validate');
const { notFound } = require('../app-helpers');

const router = express.Router();
router.use('/members', requireLogin);

function readMember(body) {
  const form = new Form(body)
    .text('FullName', 'ชื่อ-นามสกุล', { max: 100 })
    .text('Address', 'ที่อยู่', { max: 255 })
    .text('Phone', 'เบอร์โทร', { max: 15 })
    .text('Email', 'อีเมล', { max: 100 })
    .date('RegisterDate', 'วันที่สมัคร');
  if (form.values.Phone && !/^[0-9+\-\s]+$/.test(form.values.Phone)) {
    form.errors.push('เบอร์โทรใช้ได้เฉพาะตัวเลข + - และเว้นวรรค');
  }
  if (form.values.Email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.values.Email)) {
    form.errors.push('รูปแบบอีเมลไม่ถูกต้อง');
  }
  return form;
}

router.get('/members', async (req, res) => {
  const [members] = await req.app.locals.pool.query('SELECT * FROM Member ORDER BY MemberID');
  res.render('members', { members });
});

router.get('/members/add', (req, res) => {
  res.render('member-form', { action: 'add', member: { RegisterDate: req.app.locals.today() } });
});

router.post('/members/add', async (req, res) => {
  const form = readMember(req.body);
  if (!form.ok) {
    return res.status(400).render('member-form', { action: 'add', member: form.values, errors: form.errors });
  }
  await req.app.locals.pool.query('INSERT INTO Member SET ?', [form.values]);
  req.flash('success', `เพิ่มสมาชิก "${form.values.FullName}" แล้ว`);
  res.redirect('/members');
});

router.get('/members/edit/:id', async (req, res) => {
  const [[member]] = await req.app.locals.pool.query('SELECT * FROM Member WHERE MemberID = ?', [toId(req.params.id)]);
  if (!member) return notFound(res, 'ไม่พบสมาชิกคนนี้');
  res.render('member-form', { action: 'edit', member });
});

router.post('/members/edit/:id', async (req, res) => {
  const { pool } = req.app.locals;
  const id = toId(req.params.id);
  const [[exists]] = await pool.query('SELECT MemberID FROM Member WHERE MemberID = ?', [id]);
  if (!exists) return notFound(res, 'ไม่พบสมาชิกคนนี้');
  const form = readMember(req.body);
  if (!form.ok) {
    return res.status(400).render('member-form', {
      action: 'edit', member: { ...form.values, MemberID: id }, errors: form.errors,
    });
  }
  await pool.query('UPDATE Member SET ? WHERE MemberID = ?', [form.values, id]);
  req.flash('success', 'บันทึกข้อมูลสมาชิกแล้ว');
  res.redirect('/members');
});

router.post('/members/delete/:id', async (req, res) => {
  const { pool } = req.app.locals;
  const id = toId(req.params.id);
  const [[history]] = await pool.query('SELECT COUNT(*) AS n FROM BorrowTransaction WHERE MemberID = ?', [id]);
  if (history.n > 0) {
    req.flash('error', 'ลบสมาชิกคนนี้ไม่ได้ เพราะมีประวัติการยืม (เก็บประวัติไว้)');
    return res.redirect('/members');
  }
  const [r] = await pool.query('DELETE FROM Member WHERE MemberID = ?', [id]);
  req.flash(r.affectedRows ? 'success' : 'error', r.affectedRows ? 'ลบสมาชิกแล้ว' : 'ไม่พบสมาชิกคนนี้');
  res.redirect('/members');
});

module.exports = router;
