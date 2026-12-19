
require("dotenv").config();

const pool = require("./config/db");

async function createAuthTable() {
  try {
    await pool.query(`
      CREATE TABLE IF NOT EXISTS app_users (
        user_id BIGSERIAL PRIMARY KEY,
        username VARCHAR(50) NOT NULL UNIQUE,
        password_hash TEXT NOT NULL,
        full_name VARCHAR(150) NOT NULL,
        role VARCHAR(20) NOT NULL DEFAULT 'CASHIER'
          CHECK (role IN ('ADMIN', 'CASHIER')),
        is_active BOOLEAN NOT NULL DEFAULT TRUE,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );
    `);

    console.log("Authentication table app_users is ready.");

    const result = await pool.query(`
      SELECT column_name, data_type
      FROM information_schema.columns
      WHERE table_name = 'app_users'
      ORDER BY ordinal_position;
    `);

    console.table(result.rows);
  } catch (error) {
    console.error("Could not prepare authentication table:", error.message);
    process.exitCode = 1;
  } finally {
    await pool.end();
  }
}

createAuthTable();
