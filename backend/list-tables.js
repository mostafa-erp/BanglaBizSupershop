
require("dotenv").config();
const { Client } = require("pg");

const client = new Client({
  host: process.env.DB_HOST,
  port: Number(process.env.DB_PORT || 5432),
  database: process.env.DB_NAME,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
});

async function main() {
  try {
    await client.connect();

    const columns = await client.query(`
      SELECT table_name, column_name, data_type,
             is_nullable, column_default
      FROM information_schema.columns
      WHERE table_schema = 'public'
        AND table_name IN (
          'categories', 'products', 'inventory',
          'product_barcodes'
        )
      ORDER BY table_name, ordinal_position;
    `);

    console.log("\n--- Column definitions ---");
    console.table(columns.rows);

    const constraints = await client.query(`
      SELECT
        tc.table_name,
        tc.constraint_type,
        tc.constraint_name,
        kcu.column_name
      FROM information_schema.table_constraints tc
      LEFT JOIN information_schema.key_column_usage kcu
        ON tc.constraint_name = kcu.constraint_name
       AND tc.table_schema = kcu.table_schema
      WHERE tc.table_schema = 'public'
        AND tc.table_name IN (
          'categories', 'products', 'inventory',
          'product_barcodes'
        )
      ORDER BY tc.table_name, tc.constraint_type;
    `);

    console.log("\n--- Constraints ---");
    console.table(constraints.rows);
  } catch (error) {
    console.error("Inspection failed:", error.message);
  } finally {
    await client.end().catch(() => {});
  }
}

main();
