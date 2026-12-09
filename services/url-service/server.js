const express = require("express");
const cors = require("cors");
require("dotenv").config();

const urlRoutes = require("./routes/urlRoutes");
const { connectRedis } = require("./config/redis");

const app = express();
const PORT = process.env.PORT || 5001;

app.use(cors());
app.use(express.json());

app.get("/health", (req, res) => {
  res.status(200).json({
    service: "url-service",
    status: "alive",
    port: PORT,
    timestamp: new Date().toISOString(),
  });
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
