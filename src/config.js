const REQUIRED = ['DB_HOST', 'DB_USER', 'DB_NAME', 'SESSION_SECRET', 'ADMIN_USERNAME', 'ADMIN_PASSWORD'];

function intOr(value, fallback) {
  const n = Number.parseInt(value, 10);
  return Number.isFinite(n) && n >= 0 ? n : fallback;
}

/** Reads settings from environment variables (see .env.example). */
function loadConfig(env = process.env) {
  const missing = REQUIRED.filter((k) => !env[k]);
  if (missing.length) {
    throw new Error(`Missing settings: ${missing.join(', ')}. Copy .env.example to .env and fill it in.`);
  }
  return {
    port: intOr(env.PORT, 3000),
    db: {
      host: env.DB_HOST,
      port: intOr(env.DB_PORT, 3306),
      user: env.DB_USER,
      password: env.DB_PASSWORD ?? '',
      database: env.DB_NAME,
    },
    sessionSecret: env.SESSION_SECRET,
    admin: { username: env.ADMIN_USERNAME, password: env.ADMIN_PASSWORD },
    timeZone: env.TZ_NAME || 'Asia/Bangkok',
    loanDays: intOr(env.LOAN_DAYS, 14),
    finePerDay: intOr(env.FINE_PER_DAY, 5),
    production: env.NODE_ENV === 'production',
  };
}

module.exports = { loadConfig };
