
const express = require("express");
const crypto = require("crypto");
const pool = require("../config/db");
const { authenticateToken } = require("../middleware/auth");

const router = express.Router();

const ALLOWED_PAYMENT_METHODS = [
  "CASH",
  "CARD",
  "BKASH",
  "NAGAD",
  "OTHER",
];

const ALLOWED_TAX_STATUSES = [
  "TAXABLE",
  "ZERO_RATED",
  "EXEMPT",
  "NON_TAXABLE",
];

function roundMoney(value) {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

// POST /api/sales
// Creates a fully paid sale, records inventory movements,
// and updates stock within one database transaction.
router.post("/", authenticateToken, async (req, res) => {
  let client;
  let transactionStarted = false;

  try {
    client = await pool.connect();

    const {
      items,
      payment_method,
      discount_amount = 0,
    } = req.body || {};

    if (!Array.isArray(items) || items.length === 0) {
      return res.status(400).json({
        message: "At least one sale item is required.",
      });
    }

    if (!ALLOWED_PAYMENT_METHODS.includes(payment_method)) {
      return res.status(400).json({
        message: "Invalid payment method.",
      });
    }

    const discount = Number(discount_amount);

    if (!Number.isFinite(discount) || discount < 0) {
      return res.status(400).json({
        message: "Discount must be a valid non-negative amount.",
      });
    }

    // Validate and combine duplicate product IDs.
    const combinedItems = new Map();

    for (const item of items) {
      const productId = Number(item?.product_id);
      const quantity = Number(item?.quantity);

      if (
        !Number.isInteger(productId) ||
        productId <= 0 ||
        !Number.isFinite(quantity) ||
        quantity <= 0
      ) {
        return res.status(400).json({
          message:
            "Each item needs a valid product_id and positive quantity.",
        });
      }

      const combinedQuantity =
        (combinedItems.get(productId) || 0) + quantity;

      if (!Number.isFinite(combinedQuantity)) {
        return res.status(400).json({
          message: "Combined product quantity is invalid.",
        });
      }

      combinedItems.set(productId, combinedQuantity);
    }

    await client.query("BEGIN");
    transactionStarted = true;

    let subtotal = 0;
    const saleLines = [];

    // Lock inventory rows in product ID order to reduce deadlock risk.
    const sortedItems = [...combinedItems.entries()].sort(
      (a, b) => a[0] - b[0]
    );

    for (const [productId, quantity] of sortedItems) {
      const result = await client.query(
        `SELECT
           p.product_id,
           p.product_name,
           p.selling_price,
           p.tax_rate,
           p.tax_status,
           i.quantity AS available_quantity
         FROM products p
         JOIN inventory i ON i.product_id = p.product_id
         WHERE p.product_id = $1
           AND p.is_active = TRUE
         FOR UPDATE OF i`,
        [productId]
      );

      if (result.rowCount === 0) {
        throw new Error(
          `Product ${productId} not found or has no inventory.`
        );
      }

      const product = result.rows[0];

      if (!ALLOWED_TAX_STATUSES.includes(product.tax_status)) {
        throw new Error(
          `Tax status is not configured for ${product.product_name}. ` +
          "Configure its tax treatment before selling."
        );
      }

      const available = Number(product.available_quantity);
      const unitPrice = Number(product.selling_price);
      const taxRate = Number(product.tax_rate);

      if (
        !Number.isFinite(available) ||
        !Number.isFinite(unitPrice) ||
        !Number.isFinite(taxRate)
      ) {
        throw new Error(
          `Invalid price, stock, or tax configuration for ${product.product_name}.`
        );
      }

      if (quantity > available) {
        throw new Error(
          `Insufficient stock for ${product.product_name}. ` +
          `Available: ${available}.`
        );
      }

      // Only TAXABLE products use the configured tax rate.
      // Other configured classifications must have a zero rate.
      if (
        product.tax_status !== "TAXABLE" &&
        taxRate !== 0
      ) {
        throw new Error(
          `The tax rate for ${product.product_name} must be zero ` +
          `for status ${product.tax_status}.`
        );
      }

      const lineSubtotal = roundMoney(quantity * unitPrice);

      subtotal = roundMoney(subtotal + lineSubtotal);

      saleLines.push({
        product_id: Number(product.product_id),
        product_name: product.product_name,
        quantity,
        unit_price: unitPrice,
        tax_status: product.tax_status,
        tax_rate: taxRate,
        line_subtotal: lineSubtotal,
      });
    }

    if (discount > subtotal) {
      throw new Error("Discount cannot exceed the subtotal.");
    }

    if (roundMoney(subtotal - discount) <= 0) {
      throw new Error(
        "Sale total before tax must be greater than zero."
      );
    }

    // Allocate the discount proportionally across sale lines.
    // Assign the rounding remainder to the last line.
    let allocatedDiscount = 0;

    for (let index = 0; index < saleLines.length; index++) {
      const line = saleLines[index];

      if (index === saleLines.length - 1) {
        line.discount_amount = roundMoney(
          discount - allocatedDiscount
        );
      } else if (subtotal > 0) {
        line.discount_amount = roundMoney(
          discount * line.line_subtotal / subtotal
        );

        allocatedDiscount = roundMoney(
          allocatedDiscount + line.discount_amount
        );
      } else {
        line.discount_amount = 0;
      }

      const taxableBase = roundMoney(
        line.line_subtotal - line.discount_amount
      );

      line.tax_amount =
        line.tax_status === "TAXABLE"
          ? roundMoney(taxableBase * line.tax_rate / 100)
          : 0;

      line.line_total = roundMoney(
        taxableBase + line.tax_amount
      );
    }

    const taxAmount = roundMoney(
      saleLines.reduce((sum, line) => sum + line.tax_amount, 0)
    );

    const total = roundMoney(subtotal - discount + taxAmount);

    if (total <= 0) {
      throw new Error("Sale total must be greater than zero.");
    }

    // The random suffix reduces invoice number collision risk.
    const invoiceNo =
      `BB-${Date.now()}-${crypto.randomUUID().slice(0, 8).toUpperCase()}`;

    const saleResult = await client.query(
      `INSERT INTO sales
         (invoice_no, subtotal, discount_amount, tax_amount,
          total_amount, sale_status, cashier_name)
       VALUES ($1, $2, $3, $4, $5, 'COMPLETED', $6)
       RETURNING
         sale_id, invoice_no, subtotal, discount_amount,
         tax_amount, total_amount, created_at`,
      [
        invoiceNo,
        subtotal,
        discount,
        taxAmount,
        total,
        "POS Cashier",
      ]
    );

    const sale = saleResult.rows[0];

    for (const line of saleLines) {
      await client.query(
        `INSERT INTO sale_items
           (sale_id, product_id, quantity, unit_price,
            discount_amount, tax_amount, line_total)
         VALUES ($1, $2, $3, $4, $5, $6, $7)`,
        [
          sale.sale_id,
          line.product_id,
          line.quantity,
          line.unit_price,
          line.discount_amount,
          line.tax_amount,
          line.line_total,
        ]
      );

      const stockResult = await client.query(
        `UPDATE inventory
         SET quantity = quantity - $1,
             updated_at = CURRENT_TIMESTAMP
         WHERE product_id = $2
           AND quantity >= $1
         RETURNING product_id`,
        [line.quantity, line.product_id]
      );

      if (stockResult.rowCount !== 1) {
        throw new Error(
          `Stock update failed for ${line.product_name}.`
        );
      }

      await client.query(
        `INSERT INTO inventory_movements
           (product_id, movement_type, quantity_change,
            reference_type, reference_id, reason, performed_by)
         VALUES ($1, 'SALE', $2, 'SALE', $3, $4, $5)`,
        [
          line.product_id,
          -line.quantity,
          sale.sale_id,
          `POS sale ${sale.invoice_no}`,
          "POS Cashier",
        ]
      );
    }

    await client.query(
      `INSERT INTO payments
         (sale_id, payment_method, amount, payment_status)
       VALUES ($1, $2, $3, 'SUCCESS')`,
      [sale.sale_id, payment_method, total]
    );

    await client.query("COMMIT");
    transactionStarted = false;

    return res.status(201).json({
      message: "Sale completed successfully.",
      sale,
      items: saleLines,
      payment_method,
      amount_paid: total,
    });
  } catch (error) {
    if (client && transactionStarted) {
      try {
        await client.query("ROLLBACK");
      } catch (rollbackError) {
        console.error(
          "Sale rollback failed:",
          rollbackError.message
        );
      }
    }

    console.error("Sale creation failed:", error.message);

    const statusCode = error.code ? 500 : 400;

    return res.status(statusCode).json({
      message:
        statusCode === 500
          ? "Unable to complete sale because of a server or database error."
          : error.message || "Unable to complete sale.",
    });
  } finally {
    if (client) {
      client.release();
    }
  }
});

module.exports = router;
