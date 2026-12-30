const express = require("express");
const cors = require("cors");
require("dotenv").config();

const { protect, requireAdmin } = require("./middleware/authMiddleware");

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

// In-memory Gateway API Telemetry
const apiTelemetry = {
  startedAt: Date.now(),
  totalRequests: 0,
  totalDurationMs: 0,
  statusGroups: { s2xx: 0, s3xx: 0, s4xx: 0, s5xx: 0 },
  recentTimestamps: [],
  endpoints: new Map(),
};

const normalizeEndpointKey = (method, rawPath) => {
  const path = (rawPath || "/").split("?")[0];
  if (path === "/health") return `${method} /health`;
  if (path.startsWith("/api/auth/")) return `${method} ${path}`;
  if (path.startsWith("/auth/")) return `${method} /api${path}`;
  if (path === "/shorten") return `${method} /shorten`;
  if (path === "/my-links") return `${method} /my-links`;
  if (path === "/my-links/analytics") return `${method} /my-links/analytics`;
  if (/^\/my-links\/\d+$/.test(path)) return `${method} /my-links/:id`;
  if (path.startsWith("/stats/")) return `${method} ${path}`;
  if (path === "/admin/analytics") return `${method} /admin/analytics`;
  if (path === "/admin/users") return `${method} /admin/users`;
  if (/^\/admin\/users\/\d+\/role$/.test(path)) return `${method} /admin/users/:id/role`;
  if (/^\/admin\/users\/\d+$/.test(path)) return `${method} /admin/users/:id`;
  if (path === "/admin/links") return `${method} /admin/links`;
  if (/^\/admin\/links\/\d+$/.test(path)) return `${method} /admin/links/:id`;
  if (method === "GET" && /^\/[^/]+$/.test(path) && path !== "/favicon.ico") {
    return "GET /:code";
  }
  return `${method} ${path}`;
};

app.use((req, res, next) => {
  if (req.method === "OPTIONS") return next();

  const started = process.hrtime.bigint();
  res.on("finish", () => {
    const durationMs = Number(process.hrtime.bigint() - started) / 1e6;
    const now = Date.now();

    apiTelemetry.totalRequests += 1;
    apiTelemetry.totalDurationMs += durationMs;

    const code = res.statusCode;
    if (code >= 500) apiTelemetry.statusGroups.s5xx += 1;
    else if (code >= 400) apiTelemetry.statusGroups.s4xx += 1;
    else if (code >= 300) apiTelemetry.statusGroups.s3xx += 1;
    else if (code >= 200) apiTelemetry.statusGroups.s2xx += 1;

    apiTelemetry.recentTimestamps.push(now);
    const cutoff = now - 60000;
    while (
      apiTelemetry.recentTimestamps.length > 0 &&
      apiTelemetry.recentTimestamps[0] < cutoff
    ) {
      apiTelemetry.recentTimestamps.shift();
    }

    const key = normalizeEndpointKey(req.method, req.originalUrl || req.url);
    const existing = apiTelemetry.endpoints.get(key) || {
      route: key,
      hits: 0,
      totalMs: 0,
      errors: 0,
    };
    existing.hits += 1;
    existing.totalMs += durationMs;
    if (code >= 400) existing.errors += 1;
    apiTelemetry.endpoints.set(key, existing);
  });

  return next();
});

const getApiTelemetrySnapshot = () => {
  const now = Date.now();
  const cutoff = now - 60000;
  while (
    apiTelemetry.recentTimestamps.length > 0 &&
    apiTelemetry.recentTimestamps[0] < cutoff
  ) {
    apiTelemetry.recentTimestamps.shift();
  }

  const avgLatencyMs =
    apiTelemetry.totalRequests > 0
      ? Number((apiTelemetry.totalDurationMs / apiTelemetry.totalRequests).toFixed(1))
      : 0;

  const endpoints = Array.from(apiTelemetry.endpoints.values())
    .sort((a, b) => b.hits - a.hits)
    .slice(0, 12)
    .map((item) => ({
      route: item.route,
      hits: item.hits,
      avgLatencyMs: Number((item.totalMs / item.hits).toFixed(1)),
      errors: item.errors,
    }));

  return {
    uptimeSeconds: Math.floor((now - apiTelemetry.startedAt) / 1000),
    totalRequests: apiTelemetry.totalRequests,
    requestsLastMinute: apiTelemetry.recentTimestamps.length,
    avgLatencyMs,
    statusGroups: { ...apiTelemetry.statusGroups },
    endpoints,
  };
};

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

const fetchDownstreamJson = async (baseUrl, path, req, options = {}) => {
  const targetUrl = `${baseUrl.replace(/\/+$/, "")}${path}`;
  const method = options.method || "GET";
  const headers = {
    Authorization: req.headers.authorization || "",
    "x-forwarded-host": req.headers["x-forwarded-host"] || req.get("host") || "",
    "x-forwarded-proto": req.headers["x-forwarded-proto"] || req.protocol || "http",
  };

  if (options.body !== undefined) {
    headers["Content-Type"] = "application/json";
  }

  const response = await fetch(targetUrl, {
    method,
    headers,
    ...(options.body !== undefined ? { body: JSON.stringify(options.body) } : {}),
    signal: AbortSignal.timeout(30000),
  });

  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    const err = new Error(payload.message || payload.error || `Upstream error ${response.status}`);
    err.statusCode = response.status;
    throw err;
  }
  return payload;
};

// Aggregated Admin Platform Analytics (combines Auth user count + URL platform metrics + API telemetry)
app.get("/admin/analytics", protect, requireAdmin, async (req, res) => {
  try {
    const authHeader = req.headers.authorization;
    const [userStats, urlStats, authPing, urlPing] = await Promise.all([
      process.env.AUTH_SERVICE_URL
        ? fetchDownstreamJson(process.env.AUTH_SERVICE_URL, "/admin/stats", req)
        : (async () => {
            const userModel = require("./models/userModel");
            const totalRegisteredUsers = await userModel.getTotalUsersCount();
            return { totalRegisteredUsers };
          })(),
      process.env.URL_SERVICE_URL
        ? fetchDownstreamJson(process.env.URL_SERVICE_URL, "/admin/analytics", req)
        : (async () => {
            const urlController = require("./controllers/urlController");
            let captured = null;
            const fakeRes = {
              status() { return this; },
              json(data) { captured = data; return this; },
            };
            await urlController.getPlatformUrlAnalytics(req, fakeRes);
            return captured || {};
          })(),
      pingDownstreamService(process.env.AUTH_SERVICE_URL),
      pingDownstreamService(process.env.URL_SERVICE_URL),
    ]);

    const totalRegisteredUsers = Number(userStats.totalRegisteredUsers || 0);
    const totalShortenedUrls = Number(urlStats.totalShortenedUrls || 0);
    const totalAnonymousLinks = Number(urlStats.totalAnonymousLinks || 0);
    const totalAuthenticatedLinks = Number(urlStats.totalAuthenticatedLinks || 0);
    const totalRedirects = Number(urlStats.totalRedirects || 0);

    const averageLinksPerUser =
      totalRegisteredUsers > 0
        ? Number((totalAuthenticatedLinks / totalRegisteredUsers).toFixed(2))
        : 0;

    const anonymousPercent =
      totalShortenedUrls > 0
        ? Number(((totalAnonymousLinks / totalShortenedUrls) * 100).toFixed(1))
        : 0;

    const authenticatedPercent =
      totalShortenedUrls > 0
        ? Number((100 - anonymousPercent).toFixed(1))
        : 0;

    return res.json({
      totalShortenedUrls,
      totalRedirects,
      totalRegisteredUsers,
      totalAnonymousLinks,
      totalAuthenticatedLinks,
      averageLinksPerUser,
      linkDistribution: {
        anonymousCount: totalAnonymousLinks,
        authenticatedCount: totalAuthenticatedLinks,
        anonymousPercent,
        authenticatedPercent,
      },
      mostPopularLinks: urlStats.mostPopularLinks || [],
      dailyLinkCreations: urlStats.dailyLinkCreations || [],
      cacheStats: urlStats.cacheStats || {
        redisConnected: false,
        hits: 0,
        misses: 0,
        hitRatePercent: 0,
      },
      apiAnalytics: getApiTelemetrySnapshot(),
      serviceHealth: {
        auth: authPing,
        url: urlPing,
      },
      authMode: authHeader ? (process.env.AUTH_SERVICE_URL ? "proxy" : "internal") : "unknown",
    });
  } catch (err) {
    const status = err.statusCode || 502;
    return res.status(status).json({
      message: "Failed to load platform analytics",
      error: err.message,
    });
  }
});

// Admin User Management: List users enriched with link/click counts
app.get("/admin/users", protect, requireAdmin, async (req, res) => {
  try {
    const [usersPayload, summaryPayload] = await Promise.all([
      process.env.AUTH_SERVICE_URL
        ? fetchDownstreamJson(process.env.AUTH_SERVICE_URL, "/admin/users", req)
        : (async () => {
            const authController = require("./controllers/authController");
            let captured = { users: [] };
            await authController.listUsers(req, {
              status() { return this; },
              json(d) { captured = d; return this; },
            });
            return captured;
          })(),
      process.env.URL_SERVICE_URL
        ? fetchDownstreamJson(process.env.URL_SERVICE_URL, "/admin/users-summary", req)
        : (async () => {
            const urlModel = require("./models/urlModel");
            const summary = await urlModel.getUsersLinkSummary();
            return { summary };
          })(),
    ]);

    const summaryMap = new Map(
      (summaryPayload.summary || []).map((item) => [Number(item.userId), item]),
    );

    const users = (usersPayload.users || []).map((user) => {
      const stats = summaryMap.get(Number(user.id));
      return {
        ...user,
        linkCount: stats ? stats.linkCount : 0,
        totalClicks: stats ? stats.totalClicks : 0,
      };
    });

    return res.json({ users });
  } catch (err) {
    return res.status(err.statusCode || 502).json({
      message: "Failed to fetch users",
      error: err.message,
    });
  }
});

// Admin User Management: Update role ('user' | 'admin')
app.patch("/admin/users/:id/role", protect, requireAdmin, async (req, res) => {
  try {
    if (process.env.AUTH_SERVICE_URL) {
      const data = await fetchDownstreamJson(
        process.env.AUTH_SERVICE_URL,
        `/admin/users/${req.params.id}/role`,
        req,
        { method: "PATCH", body: req.body },
      );
      return res.json(data);
    }
    const authController = require("./controllers/authController");
    return authController.changeUserRole(req, res);
  } catch (err) {
    return res.status(err.statusCode || 502).json({
      message: err.message || "Failed to update user role",
    });
  }
});

// Admin User Management: Delete user + purge cached Redis links
app.delete("/admin/users/:id", protect, requireAdmin, async (req, res) => {
  try {
    if (Number(req.params.id) === req.user.id) {
      return res.status(400).json({ message: "You cannot delete your own active admin account" });
    }

    if (process.env.URL_SERVICE_URL) {
      await fetchDownstreamJson(
        process.env.URL_SERVICE_URL,
        `/admin/users/${req.params.id}/purge-cache`,
        req,
        { method: "POST" },
      ).catch(() => null);
    } else {
      const urlController = require("./controllers/urlController");
      await urlController
        .purgeUserCacheAdmin(req, { status() { return this; }, json() { return this; } })
        .catch(() => null);
    }

    if (process.env.AUTH_SERVICE_URL) {
      const data = await fetchDownstreamJson(
        process.env.AUTH_SERVICE_URL,
        `/admin/users/${req.params.id}`,
        req,
        { method: "DELETE" },
      );
      return res.json(data);
    }

    const authController = require("./controllers/authController");
    return authController.removeUser(req, res);
  } catch (err) {
    return res.status(err.statusCode || 502).json({
      message: err.message || "Failed to delete user",
    });
  }
});

// Admin Link Moderation: List & Delete any platform link
app.get("/admin/links", protect, requireAdmin, async (req, res) => {
  try {
    if (process.env.URL_SERVICE_URL) {
      const limit = Number.parseInt(req.query.limit, 10) || 100;
      const data = await fetchDownstreamJson(
        process.env.URL_SERVICE_URL,
        `/admin/links?limit=${limit}`,
        req,
      );
      return res.json(data);
    }
    const urlController = require("./controllers/urlController");
    return urlController.getAllLinksAdmin(req, res);
  } catch (err) {
    return res.status(err.statusCode || 502).json({
      message: err.message || "Failed to load platform links",
    });
  }
});

app.delete("/admin/links/:id", protect, requireAdmin, async (req, res) => {
  try {
    if (process.env.URL_SERVICE_URL) {
      const data = await fetchDownstreamJson(
        process.env.URL_SERVICE_URL,
        `/admin/links/${req.params.id}`,
        req,
        { method: "DELETE" },
      );
      return res.json(data);
    }
    const urlController = require("./controllers/urlController");
    return urlController.deleteLinkAdmin(req, res);
  } catch (err) {
    return res.status(err.statusCode || 502).json({
      message: err.message || "Failed to delete link",
    });
  }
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

