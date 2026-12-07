const crypto = require('crypto');

function safeEqual(a, b) {
  const x = Buffer.from(String(a ?? ''));
  const y = Buffer.from(String(b ?? ''));
  return x.length === y.length && crypto.timingSafeEqual(x, y);
}

/** Only logged-in staff may continue. */
function requireLogin(req, res, next) {
  if (!req.session.user) return res.redirect('/');
  next();
}

/**
 * CSRF protection: every POST must send back the token that was put into
 * the page as a hidden `_csrf` field.
 */
function csrf(req, res, next) {
  if (!req.session.csrfToken) {
    req.session.csrfToken = crypto.randomBytes(24).toString('hex');
  }
  res.locals.csrfToken = req.session.csrfToken;
  if (req.method === 'POST' && !safeEqual(req.body?._csrf, req.session.csrfToken)) {
    return res.status(403).render('error', {
      title: 'ไม่อนุญาต',
      message: 'ฟอร์มหมดอายุหรือไม่ถูกต้อง กรุณาโหลดหน้าใหม่แล้วลองอีกครั้ง',
    });
  }
  next();
}

/** One-time message shown on the next page (after a redirect). */
function flash(req, res, next) {
  res.locals.flash = req.session.flash || null;
  delete req.session.flash;
  req.flash = (type, message) => {
    req.session.flash = { type, message };
  };
  next();
}

module.exports = { safeEqual, requireLogin, csrf, flash };
