const mysql = require('mysql2/promise');

/**
 * DATE columns come back as 'YYYY-MM-DD' strings (dateStrings), so no
 * time-zone conversion can shift a date by a day.
 */
function createPool(db) {
  return mysql.createPool({
    ...db,
    charset: 'utf8mb4',
    dateStrings: true,
    decimalNumbers: true,
    connectionLimit: 10,
  });
}

/** Runs fn(conn) inside a transaction; rolls back if it throws. */
async function withTransaction(pool, fn) {
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const result = await fn(conn);
    await conn.commit();
    return result;
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }
}

module.exports = { createPool, withTransaction };
