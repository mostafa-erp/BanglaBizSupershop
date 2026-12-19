
const express = require("express");
const pool = require("../config/db");

const router = express.Router();

// GET /api/products
// Read active products with inventory and barcode information.
router.get("/", async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT
        p.product_id,
        p.sku,
        p.product_name,
        p.category_id,
        c.category_name,
        p.unit,
        p.selling_price,
        p.tax_rate,
        p.tax_status,
        COALESCE(i.available_quantity, 0) AS available_quantity,
        (
          SELECT pb.barcode
          FROM product_barcodes pb
          WHERE pb.product_id = p.product_id
          ORDER BY pb.is_primary DESC, pb.barcode_id ASC
          LIMIT 1
        ) AS barcode
      FROM products p
      LEFT JOIN categories c
        ON c.category_id = p.category_id
      LEFT JOIN (
        SELECT
          product_id,
          SUM(quantity) AS available_quantity
        FROM inventory
        GROUP BY product_id
      ) i ON i.product_id = p.product_id
      WHERE p.is_active = TRUE
      ORDER BY p.product_name ASC;
    `);

    res.json({
      success: true,
      count: result.rows.length,
      products: result.rows,
    });
  } catch (error) {
    console.error("Products API failed:", error.message);

    res.status(500).json({
      success: false,
      message: "Failed to load products",
    });
  }
});

module.exports = router;
