const express = require("express");
const cors = require("cors");
require("dotenv").config();

const urlRoutes = require("./routes/urlRoutes");
const pool = require("./config/db");
const { connectRedis } = require("./config/redis");

const app = express();
const PORT = process.env.PORT || 5001;

app.use(cors());
app.use(express.json());

app.get("/health", async (req, res) => {
  const payload = {
    service: "url-service",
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

app.use("/", urlRoutes);

const startServer = async () => {
  try {
    try {
      await connectRedis();
    } catch (redisErr) {
      console.warn(
        "⚠️  [URL Service] Redis not available, running in DB fallback mode:",
        redisErr.message,
      );
    }

    app.listen(PORT, () => {
      console.log(`[URL Service] Running on port ${PORT}`);
    });
  } catch (error) {
    console.error("[URL Service] Failed to start server:", error);
  }
};

startServer();

module.exports = app;
