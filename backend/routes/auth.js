
const express = require("express");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const pool = require("../config/db");

const router = express.Router();

router.post("/login", async (req, res) => {
  try {
    const { username, password } = req.body || {};

    if (
      typeof username !== "string" ||
      typeof password !== "string" ||
      !username.trim() ||
      !password
    ) {
      return res.status(400).json({
        message: "Username and password are required.",
      });
    }

    if (!process.env.JWT_SECRET) {
      console.error("JWT_SECRET is not configured.");
      return res.status(500).json({
        message: "Authentication is not configured.",
      });
    }

    const result = await pool.query(
      `SELECT user_id, username, password_hash, full_name, role, is_active
       FROM app_users
       WHERE username = $1
       LIMIT 1`,
      [username.trim()]
    );

    const user = result.rows[0];

    if (
      !user ||
      !user.is_active ||
      !(await bcrypt.compare(password, user.password_hash))
    ) {
      return res.status(401).json({
        message: "Invalid username or password.",
      });
    }


const token = jwt.sign(
  {
    user_id: Number(user.user_id),
    username: user.username,
    role: user.role,
  },
  process.env.JWT_SECRET,
  {
    algorithm: "HS256",
    expiresIn: "8h",
  }
);


    return res.json({
      message: "Login successful.",
      token,
      user: {
        user_id: user.user_id,
        username: user.username,
        full_name: user.full_name,
        role: user.role,
      },
    });
  } catch (error) {
    console.error("Login failed:", error.message);
    return res.status(500).json({
      message: "Unable to process login.",
    });
  }
});

module.exports = router;
