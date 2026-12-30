const express = require("express");
const {
  signup,
  login,
  getMe,
  verifyToken,
  getUserStats,
  listUsers,
  changeUserRole,
  removeUser,
} = require("../controllers/authController");
const { protect, requireAdmin } = require("../middleware/authMiddleware");

const router = express.Router();

router.post("/signup", signup);
router.post("/login", login);
router.get("/me", protect, getMe);
router.post("/verify", verifyToken);
router.get("/admin/stats", protect, requireAdmin, getUserStats);
router.get("/admin/users", protect, requireAdmin, listUsers);
router.patch("/admin/users/:id/role", protect, requireAdmin, changeUserRole);
router.delete("/admin/users/:id", protect, requireAdmin, removeUser);

// Also alias /api/auth/* and /auth/* in case the proxy preserves full path
router.post("/api/auth/signup", signup);
router.post("/api/auth/login", login);
router.get("/api/auth/me", protect, getMe);
router.post("/api/auth/verify", verifyToken);
router.get("/api/auth/admin/stats", protect, requireAdmin, getUserStats);
router.get("/api/auth/admin/users", protect, requireAdmin, listUsers);
router.patch("/api/auth/admin/users/:id/role", protect, requireAdmin, changeUserRole);
router.delete("/api/auth/admin/users/:id", protect, requireAdmin, removeUser);

router.post("/auth/signup", signup);
router.post("/auth/login", login);
router.get("/auth/me", protect, getMe);
router.post("/auth/verify", verifyToken);
router.get("/auth/admin/stats", protect, requireAdmin, getUserStats);
router.get("/auth/admin/users", protect, requireAdmin, listUsers);
router.patch("/auth/admin/users/:id/role", protect, requireAdmin, changeUserRole);
router.delete("/auth/admin/users/:id", protect, requireAdmin, removeUser);

module.exports = router;
