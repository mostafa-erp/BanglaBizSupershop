
require("dotenv").config();

const express = require("express");
const cors = require("cors");
const pool = require("./config/db");
const productsRouter = require("./routes/products");
const salesRouter = require("./routes/sales");
const authRouter = require("./routes/auth");
const {
  authenticateToken,
  requireAdmin,
} = require("./middleware/auth");

const app = express();

app.use(cors());
app.use(express.json());

// Register products API
app.use("/api/products", productsRouter);
app.use("/api/sales", salesRouter);
app.use("/api/auth", authRouter);

app.get("/", (req, res) => {
  res.json({
    message: "BanglaBiz Supershop API is running",
  });
});

app.get("/api/health", async (req, res) => {
  try {
    const result = await pool.query(
      "SELECT current_database() AS database_name"
    );

    res.json({
      status: "OK",
      database: result.rows[0].database_name,
    });
  } catch (error) {
    console.error("Health check failed:", error.message);

    res.status(500).json({
      status: "ERROR",
      message: "Database connection failed",
    });
  }
});

const PORT = Number(process.env.PORT || 5000);

app.listen(PORT, () => {
  console.log(`BanglaBiz Supershop API running on port ${PORT}`);
});
