const express = require("express");
const cors = require("cors");
require("dotenv").config();

const app = express();

// CORS middleware - must come before routes
const corsOptions = {
  origin: "*",
  credentials: true,
  methods: ["GET", "POST", "PUT", "DELETE", "PATCH", "OPTIONS"],
  allowedHeaders: ["Content-Type", "Authorization"],
};

app.use(cors(corsOptions));

// Parse JSON request bodies
app.use(express.json());

// If an external AUTH_SERVICE_URL is explicitly set in env, proxy to it.
// Otherwise, handle authentication directly with built-in auth routes.
if (process.env.AUTH_SERVICE_URL) {
  const { createProxyMiddleware, fixRequestBody } = require("http-proxy-middleware");
  const authProxy = createProxyMiddleware({
    target: process.env.AUTH_SERVICE_URL,
    changeOrigin: true,
    xfwd: true,
    on: {
      proxyReq: fixRequestBody,
      error: (err, req, res) => {
        console.error("[Gateway Proxy] Error forwarding to Auth Service:", err.message);
        res.status(503).json({
          message: "Auth service is temporarily unavailable. Please try again later.",
        });
      },
    },
  });

  app.use("/api/auth", authProxy);
  app.use("/auth", authProxy);
} else {
  const authRoutes = require("./routes/authRoutes");
  app.use("/api/auth", authRoutes);
  app.use("/auth", authRoutes);
}

const pingDownstreamService = async (baseUrl, checkDb = false) => {
  if (!baseUrl) {
    return { mode: "internal", status: "alive" };
  }

  const suffix = checkDb ? "/health?db=1" : "/health";
  const targetUrl = `${baseUrl.replace(/\/+$/, "")}${suffix}`;
  const startedAt = Date.now();

  try {
    const response = await fetch(targetUrl, {
      method: "GET",
      signal: AbortSignal.timeout(30000),
    });

    const body = await response.json().catch(() => null);

    return {
      mode: "proxy",
      url: baseUrl,
      status: response.ok ? "alive" : "unhealthy",
      statusCode: response.status,
      latencyMs: Date.now() - startedAt,
      ...(body?.database ? { database: body.database } : {}),
      ...(body?.dbError ? { dbError: body.dbError } : {}),
    };
  } catch (err) {
    return {
      mode: "proxy",
      url: baseUrl,
      status: "unreachable",
      error: err.message,
      latencyMs: Date.now() - startedAt,
    };
  }
};

// Render keep-alive health check (pings downstream microservices too)
app.get("/health", async (req, res) => {
  const checkDb = req.query.db === "1";
  const [authHealth, urlHealth] = await Promise.all([
    pingDownstreamService(process.env.AUTH_SERVICE_URL, checkDb),
    pingDownstreamService(process.env.URL_SERVICE_URL, false),
  ]);

  const allHealthy =
    authHealth.status === "alive" && urlHealth.status === "alive";

  res.status(200).json({
    service: "api-gateway",
    status: allHealthy ? "alive" : "degraded",
    authMode: authHealth.mode,
    authServiceUrl: process.env.AUTH_SERVICE_URL || "internal",
    urlMode: urlHealth.mode,
    urlServiceUrl: process.env.URL_SERVICE_URL || "internal",
    services: {
      auth: authHealth,
      url: urlHealth,
    },
    time: new Date(),
  });
});

// If an external URL_SERVICE_URL is explicitly set in env, proxy URL routes to it.
// Otherwise, handle URL shortening and redirects directly with built-in URL routes.
if (process.env.URL_SERVICE_URL) {
  const { createProxyMiddleware, fixRequestBody } = require("http-proxy-middleware");
  const urlProxy = createProxyMiddleware({
    target: process.env.URL_SERVICE_URL,
    changeOrigin: true,
    xfwd: true,
    on: {
      proxyReq: fixRequestBody,
      error: (err, req, res) => {
        console.error("[Gateway Proxy] Error forwarding to URL Service:", err.message);
        res.status(503).json({
          message: "URL service is temporarily unavailable. Please try again later.",
        });
      },
    },
  });

  app.use("/", urlProxy);
} else {
  const urlRoutes = require("./routes/urlRoutes");
  app.use("/", urlRoutes);
}

module.exports = app;

