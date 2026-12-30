const express = require("express");
const cors = require("cors");
require("dotenv").config();

const authRoutes = require("./routes/authRoutes");
const pool = require("./config/db");

const app = express();
const PORT = process.env.PORT || 5002;

app.use(cors());
app.use(express.json());

// Health check endpoint
app.get("/health", async (req, res) => {
  const payload = {
    service: "auth-service",
    status: "alive",
    port: PORT,
    dbPort: Number(process.env.DB_PORT) || 4000,
    timestamp: new Date().toISOString(),
  };

  if (req.query.db === "1") {
    try {
      await pool.query("SELECT 1");
      payload.database = "connected";
    } catch (err) {
      payload.database = "error";
      payload.dbError = err.message;
    }
  }

  res.status(200).json(payload);
});

app.use("/", authRoutes);

app.listen(PORT, () => {
  console.log(`[Auth Service] Running on port ${PORT}`);
});

module.exports = app;
