const express = require('express');
const { safeEqual, requireLogin } = require('../middleware');

const router = express.Router();

router.get('/', (req, res) => {
  if (req.session.user) return res.redirect('/home');
  res.render('login', { error: null });
});

router.post('/login', (req, res, next) => {
  const { admin } = req.app.locals.config;
  const userOk = safeEqual(req.body.username, admin.username);
  const passOk = safeEqual(req.body.password, admin.password);
  if (!userOk || !passOk) {
    return res.status(401).render('login', { error: 'ชื่อผู้ใช้หรือรหัสผ่านไม่ถูกต้อง' });
  }
  // New session id after login, so an id set before login cannot be reused.
  req.session.regenerate((err) => {
    if (err) return next(err);
    req.session.user = admin.username;
    res.redirect('/home');
  });
});

router.post('/logout', (req, res) => {
  req.session.destroy(() => {
    res.clearCookie('library.sid');
    res.redirect('/');
  });
});

router.get('/home', requireLogin, (req, res) => {
  res.render('index');
});

module.exports = router;
