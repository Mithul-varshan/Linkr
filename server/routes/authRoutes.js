const express = require("express");
const {
  signup,
  login,
  getMe,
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
router.get("/admin/stats", protect, requireAdmin, getUserStats);
router.get("/admin/users", protect, requireAdmin, listUsers);
router.patch("/admin/users/:id/role", protect, requireAdmin, changeUserRole);
router.delete("/admin/users/:id", protect, requireAdmin, removeUser);

module.exports = router;
