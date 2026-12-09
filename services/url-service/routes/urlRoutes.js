const express = require("express");
const router = express.Router();
const urlController = require("../controllers/urlController");
const { protect, optionalProtect } = require("../middleware/authMiddleware");

router.post("/shorten", optionalProtect, urlController.createShortUrl);
router.get("/my-links", protect, urlController.getMyLinks);
router.get("/stats/clicks", urlController.getGlobalClickStats);
router.get("/stats/shortened", urlController.getGlobalUrlStats);
router.delete("/my-links/:id", protect, urlController.deleteMyLink);
router.get("/:code", urlController.redirectUrl);

module.exports = router;
