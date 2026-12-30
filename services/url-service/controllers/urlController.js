const generateCode = require("../utils/generateCode");
const urlModel = require("../models/urlModel");
const { redisClient } = require("../config/redis");

const isValidHttpUrl = (value) => {
  if (!/^https?:\/\//i.test(value.trim())) return false;

  try {
    const parsed = new URL(value.trim());
    const hostname = parsed.hostname.toLowerCase();
    const isIpv4 = /^(?:\d{1,3}\.){3}\d{1,3}$/.test(hostname);
    const hasPublicDomain =
      hostname.includes(".") &&
      !hostname.startsWith(".") &&
      !hostname.endsWith(".");

    return Boolean(
      hostname &&
        (hostname === "localhost" || isIpv4 || hasPublicDomain) &&
        (parsed.protocol === "http:" || parsed.protocol === "https:"),
    );
  } catch {
    return false;
  }
};

const resolveBaseUrl = (req) => {
  if (process.env.BASE_URL) return process.env.BASE_URL;

  const forwardedProto = req.headers["x-forwarded-proto"];
  const protoValue = Array.isArray(forwardedProto)
    ? forwardedProto[0]
    : forwardedProto;
  const protocol = protoValue?.split(",")[0].trim() || req.protocol;

  const forwardedHost = req.headers["x-forwarded-host"];
  const hostValue = Array.isArray(forwardedHost)
    ? forwardedHost[0]
    : forwardedHost;
  const host = hostValue?.split(",")[0].trim() || req.get("host");

  return `${protocol}://${host}`;
};

const RESERVED_SLUGS = new Set([
  "health",
  "shorten",
  "my-links",
  "stats",
  "auth",
  "api",
]);
const MAX_RANDOM_CODE_ATTEMPTS = 5;

const isDuplicateEntryError = (err) =>
  err?.code === "ER_DUP_ENTRY" || err?.errno === 1062;

const createShortUrl = async (req, res) => {
  try {
    const { original_url, custom_code } = req.body;
    const originalUrl =
      typeof original_url === "string" ? original_url.trim() : "";

    if (!originalUrl) {
      return res.status(400).json({ message: "URL is required" });
    }

    if (!isValidHttpUrl(originalUrl)) {
      return res.status(400).json({
        message: "Please provide a valid http:// or https:// URL",
      });
    }

    const userId = req.user?.id || null;
    const customSlug = typeof custom_code === "string" ? custom_code.trim() : "";
    let shortCode = "";

    if (customSlug) {
      if (customSlug.length < 3 || customSlug.length > 50) {
        return res
          .status(400)
          .json({ message: "Custom code must be 3-50 characters long" });
      }
      if (!/^[a-zA-Z0-9_-]+$/.test(customSlug)) {
        return res.status(400).json({
          message:
            "Custom code can only contain letters, numbers, hyphens, and underscores",
        });
      }
      if (RESERVED_SLUGS.has(customSlug.toLowerCase())) {
        return res
          .status(400)
          .json({ message: "This custom code is reserved" });
      }

      const exists = await urlModel.codeExists(customSlug);
      if (exists) {
        return res
          .status(409)
          .json({ message: "This custom code is already taken" });
      }

      try {
        await urlModel.createShortUrl(originalUrl, customSlug, userId);
        shortCode = customSlug;
      } catch (insertErr) {
        if (isDuplicateEntryError(insertErr)) {
          return res
            .status(409)
            .json({ message: "This custom code is already taken" });
        }
        throw insertErr;
      }
    } else {
      for (let attempt = 0; attempt < MAX_RANDOM_CODE_ATTEMPTS; attempt += 1) {
        const candidate = generateCode();
        if (RESERVED_SLUGS.has(candidate.toLowerCase())) continue;

        try {
          await urlModel.createShortUrl(originalUrl, candidate, userId);
          shortCode = candidate;
          break;
        } catch (insertErr) {
          if (isDuplicateEntryError(insertErr)) {
            continue;
          }
          throw insertErr;
        }
      }

      if (!shortCode) {
        return res.status(503).json({
          message: "Unable to allocate a unique short code. Please try again.",
        });
      }
    }

    const baseUrl = resolveBaseUrl(req);
    return res.json({
      short_url: `${baseUrl}/${shortCode}`,
    });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
};

const cacheStats = {
  hits: 0,
  misses: 0,
};

const parseCachedEntry = (rawValue) => {
  if (!rawValue) return null;
  if (rawValue.startsWith("{")) {
    try {
      const parsed = JSON.parse(rawValue);
      if (parsed && parsed.original_url) {
        return parsed;
      }
    } catch {
      // Fall through to legacy string value
    }
  }
  return { id: null, original_url: rawValue };
};

const redirectUrl = async (req, res) => {
  try {
    const { code } = req.params;
    const shortCode = decodeURIComponent(code).trim();

    // 1. Check Redis first
    let cachedRaw = null;
    if (redisClient && redisClient.isOpen) {
      try {
        cachedRaw = await redisClient.get(`url:${shortCode}`);
      } catch (err) {
        console.warn("[URL Service] Redis GET error:", err.message);
      }
    }

    const cachedEntry = parseCachedEntry(cachedRaw);
    if (cachedEntry) {
      cacheStats.hits += 1;
      console.log("[URL Service] Redis Cache HIT");
      if (cachedEntry.id) {
        await urlModel.incrementClicks(cachedEntry.id);
      } else {
        await urlModel.incrementClicksByCode(shortCode);
      }
      return res.redirect(cachedEntry.original_url);
    }

    cacheStats.misses += 1;
    console.log("[URL Service] Redis Cache MISS (or cache offline)");

    // 2. Redis doesn't have the URL, check MySQL
    const result = await urlModel.getUrlByCode(shortCode);

    if (result.length === 0) {
      return res.status(404).json({
        message: "URL not found",
      });
    }

    const url = result[0];

    if (!url.original_url) {
      return res.status(500).json({
        message: "URL record is missing the destination address",
      });
    }

    // 3. Store URL in Redis for 1 hour
    if (redisClient && redisClient.isOpen) {
      try {
        await redisClient.set(
          `url:${shortCode}`,
          JSON.stringify({ id: url.id, original_url: url.original_url }),
          { EX: 3600 },
        );
      } catch (err) {
        console.warn("[URL Service] Redis SET error:", err.message);
      }
    }

    // 4. Increment clicks
    await urlModel.incrementClicks(url.id);

    // 5. Redirect
    return res.redirect(url.original_url);
  } catch (err) {
    return res.status(500).json({
      error: err.message,
    });
  }
};

const getMyLinks = async (req, res) => {
  try {
    const userId = req.user.id;
    const [links, totalClicks] = await Promise.all([
      urlModel.getUrlsByUserId(userId),
      urlModel.getTotalClicksByUserId(userId),
    ]);

    return res.json({ links, totalClicks });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
};

const getGlobalClickStats = async (_req, res) => {
  try {
    const totalClicks = await urlModel.getTotalClicksOverall();
    return res.json({ totalClicks });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
};

const getGlobalUrlStats = async (_req, res) => {
  try {
    const totalUrls = await urlModel.getTotalUrlsOverall();
    return res.json({ totalUrls });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
};

const deleteMyLink = async (req, res) => {
  try {
    const userId = req.user.id;
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ message: "Invalid link id" });
    }

    const existing = await urlModel.getUrlByIdAndUserId(id, userId);
    const result = await urlModel.deleteUrlByIdAndUserId(id, userId);

    if (result.affectedRows === 0) {
      return res.status(200).json({ message: "link already deleted" });
    }

    if (existing?.short_code && redisClient && redisClient.isOpen) {
      try {
        await redisClient.del(`url:${existing.short_code.trim()}`);
      } catch (err) {
        console.warn("[URL Service] Redis DEL error:", err.message);
      }
    }

    return res.json({ message: "link deleted successfully" });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
};

const formatAnalyticsLink = (link, totalClicks, baseUrl) => {
  if (!link) return null;
  const clicks = Number(link.clicks || 0);
  const clickShare =
    totalClicks > 0 ? Number(((clicks / totalClicks) * 100).toFixed(1)) : 0;

  return {
    id: link.id,
    short_code: link.short_code,
    short_url: `${baseUrl}/${link.short_code}`,
    original_url: link.original_url,
    clicks,
    click_share: clickShare,
    created_at: link.created_at,
  };
};

const getMyLinkAnalytics = async (req, res) => {
  try {
    const userId = req.user.id;
    const baseUrl = resolveBaseUrl(req);
    const analytics = await urlModel.getUserAnalytics(userId);
    const totalClicks = analytics.totalClicks;

    return res.json({
      totalLinks: analytics.totalLinks,
      totalClicks,
      linksCreatedThisMonth: analytics.linksThisMonth,
      zeroClickCount: analytics.zeroClickLinks.length,
      mostClickedLink: formatAnalyticsLink(
        analytics.mostClickedLink,
        totalClicks,
        baseUrl,
      ),
      leastClickedLink: formatAnalyticsLink(
        analytics.leastClickedLink,
        totalClicks,
        baseUrl,
      ),
      topLinks: analytics.topLinks.map((link) =>
        formatAnalyticsLink(link, totalClicks, baseUrl),
      ),
      zeroClickLinks: analytics.zeroClickLinks.map((link) =>
        formatAnalyticsLink(link, totalClicks, baseUrl),
      ),
      recentLinks: analytics.recentLinks.map((link) =>
        formatAnalyticsLink(link, totalClicks, baseUrl),
      ),
      clickShareByLink: analytics.allLinksByClicks.map((link) =>
        formatAnalyticsLink(link, totalClicks, baseUrl),
      ),
    });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
};

const getPlatformUrlAnalytics = async (req, res) => {
  try {
    const baseUrl = resolveBaseUrl(req);
    const data = await urlModel.getPlatformAnalytics();
    const totalRedirects = data.totalRedirects;
    const totalCacheLookups = cacheStats.hits + cacheStats.misses;
    const cacheHitRate =
      totalCacheLookups > 0
        ? Number(((cacheStats.hits / totalCacheLookups) * 100).toFixed(1))
        : 0;

    return res.json({
      ...data,
      cacheStats: {
        redisConnected: Boolean(redisClient && redisClient.isOpen),
        hits: cacheStats.hits,
        misses: cacheStats.misses,
        hitRatePercent: cacheHitRate,
      },
      mostPopularLinks: data.mostPopularLinks.map((link) => ({
        ...formatAnalyticsLink(link, totalRedirects, baseUrl),
        is_anonymous: link.user_id === null,
      })),
    });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
};

const getUsersLinkSummaryAdmin = async (_req, res) => {
  try {
    const summary = await urlModel.getUsersLinkSummary();
    return res.json({ summary });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
};

const purgeUserCacheAdmin = async (req, res) => {
  try {
    const userId = Number(req.params.id);
    if (!Number.isInteger(userId) || userId <= 0) {
      return res.status(400).json({ message: "Invalid user id" });
    }

    const codes = await urlModel.getShortCodesByUserId(userId);
    if (codes.length > 0 && redisClient && redisClient.isOpen) {
      await Promise.all(
        codes.map((code) =>
          redisClient.del(`url:${String(code).trim()}`).catch(() => null),
        ),
      );
    }

    return res.json({ purged: codes.length });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
};

const getAllLinksAdmin = async (req, res) => {
  try {
    const baseUrl = resolveBaseUrl(req);
    const links = await urlModel.getAllLinksForAdmin(req.query.limit || 100);
    return res.json({
      links: links.map((link) => ({
        id: link.id,
        short_code: link.short_code,
        short_url: `${baseUrl}/${link.short_code}`,
        original_url: link.original_url,
        clicks: Number(link.clicks || 0),
        user_id: link.user_id,
        is_anonymous: link.user_id === null,
        created_at: link.created_at,
      })),
    });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
};

const deleteLinkAdmin = async (req, res) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ message: "Invalid link id" });
    }

    const existing = await urlModel.getUrlByIdAdmin(id);
    if (!existing) {
      return res.status(404).json({ message: "Link not found" });
    }

    await urlModel.deleteUrlByIdAdmin(id);

    if (existing.short_code && redisClient && redisClient.isOpen) {
      try {
        await redisClient.del(`url:${existing.short_code.trim()}`);
      } catch (err) {
        console.warn("[URL Service] Redis DEL error:", err.message);
      }
    }

    return res.json({ message: "Link deleted by admin", deletedId: id });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
};

module.exports = {
  createShortUrl,
  redirectUrl,
  getMyLinks,
  getMyLinkAnalytics,
  getPlatformUrlAnalytics,
  getUsersLinkSummaryAdmin,
  purgeUserCacheAdmin,
  getAllLinksAdmin,
  deleteLinkAdmin,
  getGlobalClickStats,
  getGlobalUrlStats,
  deleteMyLink,
};
