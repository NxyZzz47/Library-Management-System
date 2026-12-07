const path = require('path');
const express = require('express');
const session = require('express-session');
const { csrf, flash } = require('./middleware');
const dates = require('./dates');

/**
 * Builds the Express app. `now` can be replaced in tests to move the clock.
 */
function createApp({ pool, config, now = () => new Date() }) {
  const app = express();

  app.set('view engine', 'ejs');
  app.set('views', path.join(__dirname, '..', 'views'));
  if (config.production) app.set('trust proxy', 1);

  app.locals.today = () => dates.today(config.timeZone, now());
  app.locals.config = config;
  app.locals.pool = pool;

  app.use(express.static(path.join(__dirname, '..', 'public')));
  app.use(express.urlencoded({ extended: false }));
  app.use(
    session({
      name: 'library.sid',
      secret: config.sessionSecret,
      resave: false,
      saveUninitialized: false,
      cookie: {
        httpOnly: true,
        sameSite: 'lax',
        secure: config.production,
        maxAge: 8 * 60 * 60 * 1000,
      },
    }),
  );
  app.use(flash);
  app.use((req, res, next) => {
    res.locals.user = req.session.user || null;
    res.locals.errors = [];
    next();
  });
  // After the locals above, so its error page can render the header.
  app.use(csrf);

  app.use(require('./routes/auth'));
  app.use(require('./routes/books'));
  app.use(require('./routes/members'));
  app.use(require('./routes/borrow'));
  app.use(require('./routes/authors'));
  app.use(require('./routes/categories'));

  app.use((req, res) => {
    res.status(404).render('error', { title: 'ไม่พบหน้า', message: 'ไม่พบหน้าหรือข้อมูลที่ต้องการ' });
  });

  // eslint-disable-next-line no-unused-vars
  app.use((err, req, res, next) => {
    console.error(err);
    res.status(500).render('error', {
      title: 'เกิดข้อผิดพลาด',
      message: 'ระบบขัดข้อง กรุณาลองใหม่อีกครั้ง',
    });
  });

  return app;
}

module.exports = { createApp };
