require('dotenv').config();

const { loadConfig } = require('./src/config');
const { createPool } = require('./src/db');
const { createApp } = require('./src/app');

async function main() {
  const config = loadConfig();
  const pool = createPool(config.db);

  try {
    await pool.query('SELECT 1');
  } catch (err) {
    console.error(`❌ Cannot connect to MySQL (${config.db.host}/${config.db.database}): ${err.message}`);
    process.exit(1);
  }
  console.log(`✅ Connected to MySQL database: ${config.db.database}`);

  const app = createApp({ pool, config });
  app.listen(config.port, () => {
    console.log(`🚀 Server running at http://localhost:${config.port}`);
  });
}

main().catch((err) => {
  console.error(`❌ ${err.message}`);
  process.exit(1);
});
