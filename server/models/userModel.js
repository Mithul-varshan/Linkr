const db = require("../config/db");

const findByEmail = async (email) => {
  const sql = "SELECT id, email, password, role FROM users WHERE email = ? LIMIT 1";
  const [rows] = await db.execute(sql, [email]);
  return rows[0] || null;
};

const findById = async (id) => {
  const sql = "SELECT id, email, role FROM users WHERE id = ? LIMIT 1";
  const [rows] = await db.execute(sql, [id]);
  return rows[0] || null;
};

const createUser = async (email, hashedPassword, role = "user") => {
  const sql = "INSERT INTO users (email, password, role) VALUES (?, ?, ?)";
  const [result] = await db.execute(sql, [email, hashedPassword, role]);
  return result.insertId;
};

const getTotalUsersCount = async () => {
  const sql = "SELECT COUNT(*) AS total_users FROM users";
  const [rows] = await db.execute(sql);
  return Number(rows[0]?.total_users || 0);
};

const getAllUsers = async () => {
  const sql = "SELECT id, email, role FROM users ORDER BY id DESC";
  const [rows] = await db.execute(sql);
  return rows;
};

const updateUserRole = async (id, role) => {
  const sql = "UPDATE users SET role = ? WHERE id = ?";
  const [result] = await db.execute(sql, [role, id]);
  return result;
};

const deleteUserById = async (id) => {
  const sql = "DELETE FROM users WHERE id = ?";
  const [result] = await db.execute(sql, [id]);
  return result;
};

module.exports = {
  findByEmail,
  findById,
  createUser,
  getTotalUsersCount,
  getAllUsers,
  updateUserRole,
  deleteUserById,
};
