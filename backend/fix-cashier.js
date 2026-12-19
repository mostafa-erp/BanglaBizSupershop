
require("dotenv").config();

const bcrypt = require("bcryptjs");
const readline = require("readline");
const pool = require("./config/db");

const rl = readline.createInterface({
  input: process.stdin,
  output: process.stdout,
});

function ask(question) {
  return new Promise((resolve) => rl.question(question, resolve));
}

async function main() {
  try {
    const fullName = (await ask("Enter the cashier's full name: ")).trim();
    const password = await ask("Enter a NEW password (12+ characters): ");

    if (!fullName || password.length < 12) {
      throw new Error("Full name is required; password must be at least 12 characters.");
    }

    const passwordHash = await bcrypt.hash(password, 12);

    const result = await pool.query(
      `UPDATE app_users
       SET full_name = $1,
           password_hash = $2,
           role = 'CASHIER',
           updated_at = NOW()
       WHERE username = $3
       RETURNING user_id, username, full_name, role, is_active`,
      [fullName, passwordHash, "cashier"]
    );

    if (result.rowCount === 0) {
      console.log("No account named cashier was found. Nothing was changed.");
    } else {
      console.log("Cashier account updated:");
      console.table(result.rows);
    }
  } catch (error) {
    console.error("Update failed:", error.message);
    process.exitCode = 1;
  } finally {
    rl.close();
    await pool.end();
  }
}

main();
