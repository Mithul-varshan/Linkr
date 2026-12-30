const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const userModel = require("../models/userModel");

const getAdminAllowlist = () =>
  new Set(
    (process.env.ADMIN_EMAILS || "")
      .split(",")
      .map((item) => item.trim().toLowerCase())
      .filter(Boolean),
  );

const resolveRole = (email, dbRole = "user") => {
  if (email && getAdminAllowlist().has(email.trim().toLowerCase())) {
    return "admin";
  }
  return dbRole || "user";
};

const createToken = (id, role = "user") => {
  const secret = process.env.JWT_SECRET || "fallback_secret";
  const expiresIn = process.env.JWT_EXPIRES_IN || "7d";
  return jwt.sign({ id, role }, secret, { expiresIn });
};

const signup = async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({ message: "Email and password are required" });
    }

    const normalizedEmail = email.trim().toLowerCase();
    const existing = await userModel.findByEmail(normalizedEmail);
    if (existing) {
      return res.status(409).json({ message: "User already exists" });
    }

    const role = resolveRole(normalizedEmail, "user");
    const hashedPassword = await bcrypt.hash(password, 10);
    const userId = await userModel.createUser(normalizedEmail, hashedPassword, role);
    const token = createToken(userId, role);

    return res.status(201).json({
      message: "Signup successful",
      user: { id: userId, email: normalizedEmail, role },
      token,
    });
  } catch (err) {
    return res.status(500).json({ message: "Signup failed", error: err.message });
  }
};

const login = async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({ message: "Email and password are required" });
    }

    const normalizedEmail = email.trim().toLowerCase();
    const user = await userModel.findByEmail(normalizedEmail);
    if (!user) {
      return res.status(401).json({ message: "Invalid credentials" });
    }

    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      return res.status(401).json({ message: "Invalid credentials" });
    }

    const role = resolveRole(user.email, user.role);
    const token = createToken(user.id, role);

    return res.json({
      message: "Login successful",
      user: { id: user.id, email: user.email, role },
      token,
    });
  } catch (err) {
    return res.status(500).json({ message: "Login failed", error: err.message });
  }
};

const getMe = async (req, res) => {
  const user = req.user
    ? {
        ...req.user,
        role: resolveRole(req.user.email, req.user.role),
      }
    : null;

  return res.json({ user });
};

const verifyToken = async (req, res) => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      return res.status(401).json({ valid: false, message: "Token missing" });
    }

    const token = authHeader.split(" ")[1];
    const secret = process.env.JWT_SECRET || "fallback_secret";
    const decoded = jwt.verify(token, secret);

    const user = await userModel.findById(decoded.id);
    if (!user) {
      return res.status(401).json({ valid: false, message: "User not found" });
    }

    return res.json({
      valid: true,
      user: {
        ...user,
        role: resolveRole(user.email, user.role),
      },
    });
  } catch (err) {
    return res.status(401).json({ valid: false, message: "Invalid token", error: err.message });
  }
};

const getUserStats = async (_req, res) => {
  try {
    const totalRegisteredUsers = await userModel.getTotalUsersCount();
    return res.json({ totalRegisteredUsers });
  } catch (err) {
    return res.status(500).json({ message: "Failed to fetch user stats", error: err.message });
  }
};

const listUsers = async (_req, res) => {
  try {
    const rows = await userModel.getAllUsers();
    const users = rows.map((u) => ({
      id: u.id,
      email: u.email,
      role: resolveRole(u.email, u.role),
    }));
    return res.json({ users });
  } catch (err) {
    return res.status(500).json({ message: "Failed to fetch users", error: err.message });
  }
};

const changeUserRole = async (req, res) => {
  try {
    const targetId = Number(req.params.id);
    const { role } = req.body;

    if (!Number.isInteger(targetId) || targetId <= 0) {
      return res.status(400).json({ message: "Invalid user id" });
    }

    if (role !== "user" && role !== "admin") {
      return res.status(400).json({ message: "Role must be 'user' or 'admin'" });
    }

    if (req.user && req.user.id === targetId && role !== "admin") {
      return res.status(400).json({ message: "You cannot demote your own admin account" });
    }

    const existing = await userModel.findById(targetId);
    if (!existing) {
      return res.status(404).json({ message: "User not found" });
    }

    await userModel.updateUserRole(targetId, role);
    return res.json({
      message: "User role updated",
      user: { id: existing.id, email: existing.email, role },
    });
  } catch (err) {
    return res.status(500).json({ message: "Failed to update user role", error: err.message });
  }
};

const removeUser = async (req, res) => {
  try {
    const targetId = Number(req.params.id);
    if (!Number.isInteger(targetId) || targetId <= 0) {
      return res.status(400).json({ message: "Invalid user id" });
    }

    if (req.user && req.user.id === targetId) {
      return res.status(400).json({ message: "You cannot delete your own active admin account" });
    }

    const result = await userModel.deleteUserById(targetId);
    if (result.affectedRows === 0) {
      return res.status(404).json({ message: "User not found" });
    }

    return res.json({ message: "User deleted successfully", deletedUserId: targetId });
  } catch (err) {
    return res.status(500).json({ message: "Failed to delete user", error: err.message });
  }
};

module.exports = {
  signup,
  login,
  getMe,
  verifyToken,
  getUserStats,
  listUsers,
  changeUserRole,
  removeUser,
};
