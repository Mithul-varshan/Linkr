const express = require("express");
const router = express.Router();
const urlController = require("../controllers/urlController");
const { protect, optionalProtect, requireAdmin } = require("../middleware/authMiddleware");

router.post("/shorten", optionalProtect, urlController.createShortUrl);
router.get("/my-links", protect, urlController.getMyLinks);
router.get("/my-links/analytics", protect, urlController.getMyLinkAnalytics);
router.get("/admin/analytics", protect, requireAdmin, urlController.getPlatformUrlAnalytics);
router.get("/admin/users-summary", protect, requireAdmin, urlController.getUsersLinkSummaryAdmin);
router.post("/admin/users/:id/purge-cache", protect, requireAdmin, urlController.purgeUserCacheAdmin);
router.get("/admin/links", protect, requireAdmin, urlController.getAllLinksAdmin);
router.delete("/admin/links/:id", protect, requireAdmin, urlController.deleteLinkAdmin);
router.get("/stats/clicks", urlController.getGlobalClickStats);
router.get("/stats/shortened", urlController.getGlobalUrlStats);
router.get("/:code", urlController.redirectUrl);
router.delete("/my-links/:id", protect, urlController.deleteMyLink);

module.exports = router;
