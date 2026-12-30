const db = require("../config/db");

const createShortUrl = async (originalUrl, shortCode, userId) => {
  const sql =
    "INSERT INTO urls (original_url, short_code, user_id) values (?,?,?)";
  const [result] = await db.execute(sql, [originalUrl, shortCode, userId]);
  return result;
};

const getUrlByCode = async (code) => {
  const sql = "select * from urls where short_code = ? limit 1";
  const [rows] = await db.execute(sql, [code]);
  return rows;
};

const codeExists = async (code) => {
  const sql = "select id from urls where short_code = ? limit 1";
  const [rows] = await db.execute(sql, [code]);
  return rows.length > 0;
};

const getUrlsByUserId = async (userId) => {
  const sql =
    "select id, original_url, short_code, clicks, created_at from urls where user_id = ? order by id desc";
  const [rows] = await db.execute(sql, [userId]);
  return rows;
};

const getTotalClicksByUserId = async (userId) => {
  const sql =
    "select COALESCE(SUM(clicks), 0) as total_clicks from urls where user_id = ?";
  const [rows] = await db.execute(sql, [userId]);
  return Number(rows[0]?.total_clicks || 0);
};

const getTotalClicksOverall = async () => {
  const sql = "select COALESCE(SUM(clicks), 0) as total_clicks from urls";
  const [rows] = await db.execute(sql);
  return Number(rows[0]?.total_clicks || 0);
};

const getTotalUrlsOverall = async () => {
  const sql = "select COUNT(*) as total_urls from urls";
  const [rows] = await db.execute(sql);
  return Number(rows[0]?.total_urls || 0);
};

const getUrlByIdAndUserId = async (id, userId) => {
  const sql = "select id, short_code from urls where id = ? and user_id = ? limit 1";
  const [rows] = await db.execute(sql, [id, userId]);
  return rows[0] || null;
};

const deleteUrlByIdAndUserId = async (id, userId) => {
  const sql = "delete from urls where id = ? and user_id = ?";
  const [result] = await db.execute(sql, [id, userId]);
  return result;
};

const incrementClicks = async (id) => {
  const sql = "UPDATE urls SET clicks = clicks + 1 WHERE id = ?";
  const [result] = await db.execute(sql, [id]);
  return result;
};

const incrementClicksByCode = async (code) => {
  const sql = "UPDATE urls SET clicks = clicks + 1 WHERE short_code = ?";
  const [result] = await db.execute(sql, [code]);
  return result;
};

const getUserAnalytics = async (userId) => {
  const [
    [summaryRows],
    [monthRows],
    [mostClickedRows],
    [leastClickedRows],
    [topLinks],
    [zeroClickLinks],
    [recentLinks],
    [shareRows],
  ] = await Promise.all([
    db.execute(
      "SELECT COUNT(*) AS total_links, COALESCE(SUM(clicks), 0) AS total_clicks FROM urls WHERE user_id = ?",
      [userId],
    ),
    db.execute(
      "SELECT COUNT(*) AS links_this_month FROM urls WHERE user_id = ? AND created_at >= DATE_FORMAT(NOW(), '%Y-%m-01 00:00:00')",
      [userId],
    ),
    db.execute(
      "SELECT id, original_url, short_code, clicks, created_at FROM urls WHERE user_id = ? ORDER BY clicks DESC, id DESC LIMIT 1",
      [userId],
    ),
    db.execute(
      "SELECT id, original_url, short_code, clicks, created_at FROM urls WHERE user_id = ? ORDER BY clicks ASC, id DESC LIMIT 1",
      [userId],
    ),
    db.execute(
      "SELECT id, original_url, short_code, clicks, created_at FROM urls WHERE user_id = ? ORDER BY clicks DESC, id DESC LIMIT 5",
      [userId],
    ),
    db.execute(
      "SELECT id, original_url, short_code, clicks, created_at FROM urls WHERE user_id = ? AND clicks = 0 ORDER BY id DESC",
      [userId],
    ),
    db.execute(
      "SELECT id, original_url, short_code, clicks, created_at FROM urls WHERE user_id = ? ORDER BY created_at DESC, id DESC LIMIT 5",
      [userId],
    ),
    db.execute(
      "SELECT id, original_url, short_code, clicks, created_at FROM urls WHERE user_id = ? ORDER BY clicks DESC, id DESC",
      [userId],
    ),
  ]);

  return {
    totalLinks: Number(summaryRows[0]?.total_links || 0),
    totalClicks: Number(summaryRows[0]?.total_clicks || 0),
    linksThisMonth: Number(monthRows[0]?.links_this_month || 0),
    mostClickedLink: mostClickedRows[0] || null,
    leastClickedLink: leastClickedRows[0] || null,
    topLinks,
    zeroClickLinks,
    recentLinks,
    allLinksByClicks: shareRows,
  };
};

const getPlatformAnalytics = async () => {
  const [[summaryRows], [popularLinks], [dailyRows]] = await Promise.all([
    db.execute(
      `SELECT
        COUNT(*) AS total_urls,
        COALESCE(SUM(clicks), 0) AS total_redirects,
        COALESCE(SUM(CASE WHEN user_id IS NULL THEN 1 ELSE 0 END), 0) AS anonymous_links,
        COALESCE(SUM(CASE WHEN user_id IS NOT NULL THEN 1 ELSE 0 END), 0) AS authenticated_links
      FROM urls`,
    ),
    db.execute(
      "SELECT id, original_url, short_code, user_id, clicks, created_at FROM urls ORDER BY clicks DESC, id DESC LIMIT 10",
    ),
    db.execute(
      `SELECT
        DATE_FORMAT(created_at, '%Y-%m-%d') AS date,
        COUNT(*) AS count,
        COALESCE(SUM(CASE WHEN user_id IS NULL THEN 1 ELSE 0 END), 0) AS anonymous_count,
        COALESCE(SUM(CASE WHEN user_id IS NOT NULL THEN 1 ELSE 0 END), 0) AS authenticated_count
      FROM urls
      WHERE created_at >= DATE_SUB(CURDATE(), INTERVAL 13 DAY)
      GROUP BY DATE_FORMAT(created_at, '%Y-%m-%d')
      ORDER BY date ASC`,
    ),
  ]);

  const summary = summaryRows[0] || {};
  return {
    totalShortenedUrls: Number(summary.total_urls || 0),
    totalRedirects: Number(summary.total_redirects || 0),
    totalAnonymousLinks: Number(summary.anonymous_links || 0),
    totalAuthenticatedLinks: Number(summary.authenticated_links || 0),
    mostPopularLinks: popularLinks,
    dailyLinkCreations: dailyRows.map((row) => ({
      date: row.date,
      count: Number(row.count || 0),
      anonymousCount: Number(row.anonymous_count || 0),
      authenticatedCount: Number(row.authenticated_count || 0),
    })),
  };
};

const getUsersLinkSummary = async () => {
  const sql =
    "SELECT user_id, COUNT(*) AS link_count, COALESCE(SUM(clicks), 0) AS total_clicks FROM urls WHERE user_id IS NOT NULL GROUP BY user_id";
  const [rows] = await db.execute(sql);
  return rows.map((row) => ({
    userId: Number(row.user_id),
    linkCount: Number(row.link_count || 0),
    totalClicks: Number(row.total_clicks || 0),
  }));
};

const getShortCodesByUserId = async (userId) => {
  const sql = "SELECT short_code FROM urls WHERE user_id = ?";
  const [rows] = await db.execute(sql, [userId]);
  return rows.map((r) => r.short_code);
};

const getAllLinksForAdmin = async (limit = 100) => {
  const safeLimit = Math.min(Math.max(1, Number.parseInt(limit, 10) || 100), 250);
  const sql = `SELECT id, original_url, short_code, user_id, clicks, created_at FROM urls ORDER BY id DESC LIMIT ${safeLimit}`;
  const [rows] = await db.query(sql);
  return rows;
};

const getUrlByIdAdmin = async (id) => {
  const sql = "SELECT id, short_code FROM urls WHERE id = ? LIMIT 1";
  const [rows] = await db.execute(sql, [id]);
  return rows[0] || null;
};

const deleteUrlByIdAdmin = async (id) => {
  const sql = "DELETE FROM urls WHERE id = ?";
  const [result] = await db.execute(sql, [id]);
  return result;
};

module.exports = {
  createShortUrl,
  getUrlByCode,
  codeExists,
  getUrlsByUserId,
  getTotalClicksByUserId,
  getTotalClicksOverall,
  getTotalUrlsOverall,
  getUrlByIdAndUserId,
  deleteUrlByIdAndUserId,
  incrementClicks,
  incrementClicksByCode,
  getUserAnalytics,
  getPlatformAnalytics,
  getUsersLinkSummary,
  getShortCodesByUserId,
  getAllLinksForAdmin,
  getUrlByIdAdmin,
  deleteUrlByIdAdmin,
};
