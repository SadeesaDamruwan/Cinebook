const crypto = require("crypto");
const express = require("express");
const bcrypt = require("bcryptjs");
const { users, sanitizeUser } = require("../store");
const { authenticate, authorize } = require("../middleware/auth");
const { isDBConnected } = require("../db");
const User = require("../models/User");

const router = express.Router();
const VALID_ROLES = new Set(["customer", "moderator", "admin"]);
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

router.use(authenticate);

// GET /api/users/me
router.get("/me", (req, res) => {
  return res.json({ user: req.user });
});

// PATCH /api/users/me
router.patch("/me", async (req, res, next) => {
  try {
    if (isDBConnected()) {
      const user = await User.findOne({ id: req.user.id });
      if (!user) return res.status(404).json({ error: "User not found" });

      if (req.body.name !== undefined) {
        const name = String(req.body.name).trim();
        if (!name) return res.status(400).json({ error: "Name cannot be empty" });
        user.name = name;
      }
      if (req.body.email !== undefined) {
        const email = String(req.body.email).trim().toLowerCase();
        if (!EMAIL_REGEX.test(email)) return res.status(400).json({ error: "Valid email address is required" });
        const dup = await User.findOne({ email, id: { $ne: user.id } });
        if (dup) return res.status(409).json({ error: "Email is already in use" });
        user.email = email;
      }
      if (req.body.password !== undefined) {
        const password = String(req.body.password);
        if (password.length < 8) {
          return res.status(400).json({ error: "Password must be at least 8 characters" });
        }
        user.passwordHash = await bcrypt.hash(password, 10);
      }
      await user.save();
      return res.json({ user: user.toJSON() });
    }

    const user = users.find((u) => u.id === req.user.id);
    if (!user) return res.status(404).json({ error: "User not found" });

    if (req.body.name !== undefined) {
      const name = String(req.body.name).trim();
      if (!name) return res.status(400).json({ error: "Name cannot be empty" });
      user.name = name;
    }

    if (req.body.email !== undefined) {
      const email = String(req.body.email).trim().toLowerCase();
      if (!EMAIL_REGEX.test(email)) return res.status(400).json({ error: "Valid email address is required" });
      const duplicate = users.find((u) => u.email === email && u.id !== user.id);
      if (duplicate) return res.status(409).json({ error: "Email is already in use" });
      user.email = email;
    }

    if (req.body.password !== undefined) {
      const password = String(req.body.password);
      if (password.length < 8) {
        return res.status(400).json({ error: "Password must be at least 8 characters" });
      }
      user.passwordHash = await bcrypt.hash(password, 10);
    }

    user.updatedAt = new Date().toISOString();
    return res.json({ user: sanitizeUser(user) });
  } catch (err) {
    return next(err);
  }
});

// GET /api/users (Admin only)
router.get("/", authorize("admin"), async (req, res, next) => {
  try {
    if (isDBConnected()) {
      const docs = await User.find().sort({ createdAt: -1 });
      return res.json({ users: docs.map((d) => d.toJSON()) });
    }
    return res.json({ users: users.map(sanitizeUser) });
  } catch (err) {
    return next(err);
  }
});

// GET /api/users/:id (Admin only)
router.get("/:id", authorize("admin"), async (req, res, next) => {
  try {
    if (isDBConnected()) {
      const doc = await User.findOne({ id: req.params.id });
      if (!doc) return res.status(404).json({ error: "User not found" });
      return res.json({ user: doc.toJSON() });
    }
    const user = users.find((u) => u.id === req.params.id);
    if (!user) return res.status(404).json({ error: "User not found" });
    return res.json({ user: sanitizeUser(user) });
  } catch (err) {
    return next(err);
  }
});

// POST /api/users (Admin create user)
router.post("/", authorize("admin"), async (req, res, next) => {
  try {
    const name = String(req.body.name || "").trim();
    const email = String(req.body.email || "").trim().toLowerCase();
    const password = String(req.body.password || "");
    const role = VALID_ROLES.has(req.body.role) ? req.body.role : "customer";

    if (!name || !EMAIL_REGEX.test(email) || password.length < 8) {
      return res.status(400).json({
        error: "Name, valid email, and password (min 8 chars) are required",
      });
    }

    const passwordHash = await bcrypt.hash(password, 10);

    if (isDBConnected()) {
      const existing = await User.findOne({ email });
      if (existing) return res.status(409).json({ error: "Email is already registered" });
      const created = await User.create({
        id: crypto.randomUUID(),
        name,
        email,
        passwordHash,
        role,
        isActive: req.body.isActive !== undefined ? Boolean(req.body.isActive) : true,
      });
      return res.status(201).json({ user: created.toJSON() });
    }

    if (users.some((u) => u.email === email)) {
      return res.status(409).json({ error: "Email is already registered" });
    }

    const now = new Date().toISOString();
    const user = {
      id: crypto.randomUUID(),
      name,
      email,
      passwordHash,
      role,
      isActive: req.body.isActive !== undefined ? Boolean(req.body.isActive) : true,
      createdAt: now,
      updatedAt: now,
    };

    users.push(user);
    return res.status(201).json({ user: sanitizeUser(user) });
  } catch (err) {
    return next(err);
  }
});

// PATCH /api/users/:id (Admin update user / role / status)
router.patch("/:id", authorize("admin"), async (req, res, next) => {
  try {
    if (isDBConnected()) {
      const user = await User.findOne({ id: req.params.id });
      if (!user) return res.status(404).json({ error: "User not found" });

      if (req.body.name !== undefined) {
        const name = String(req.body.name).trim();
        if (!name) return res.status(400).json({ error: "Name cannot be empty" });
        user.name = name;
      }
      if (req.body.email !== undefined) {
        const email = String(req.body.email).trim().toLowerCase();
        if (!EMAIL_REGEX.test(email)) return res.status(400).json({ error: "Valid email address is required" });
        const dup = await User.findOne({ email, id: { $ne: user.id } });
        if (dup) return res.status(409).json({ error: "Email already in use" });
        user.email = email;
      }
      if (req.body.role !== undefined) {
        if (!VALID_ROLES.has(req.body.role)) return res.status(400).json({ error: "Invalid role" });
        if (user.id === req.user.id && req.body.role !== "admin") {
          return res.status(400).json({ error: "Admins cannot demote their own active account" });
        }
        user.role = req.body.role;
      }
      if (req.body.isActive !== undefined) {
        if (user.id === req.user.id && !Boolean(req.body.isActive)) {
          return res.status(400).json({ error: "Admins cannot deactivate their own active account" });
        }
        user.isActive = Boolean(req.body.isActive);
      }
      if (req.body.password !== undefined) {
        const password = String(req.body.password);
        if (password.length < 8) {
          return res.status(400).json({ error: "Password must be at least 8 characters" });
        }
        user.passwordHash = await bcrypt.hash(password, 10);
      }
      await user.save();
      return res.json({ user: user.toJSON() });
    }

    const user = users.find((u) => u.id === req.params.id);
    if (!user) return res.status(404).json({ error: "User not found" });

    if (req.body.name !== undefined) {
      const name = String(req.body.name).trim();
      if (!name) return res.status(400).json({ error: "Name cannot be empty" });
      user.name = name;
    }

    if (req.body.email !== undefined) {
      const email = String(req.body.email).trim().toLowerCase();
      if (!EMAIL_REGEX.test(email)) {
        return res.status(400).json({ error: "Valid email address is required" });
      }
      const duplicate = users.find((u) => u.email === email && u.id !== user.id);
      if (duplicate) return res.status(409).json({ error: "Email already in use" });
      user.email = email;
    }

    if (req.body.role !== undefined) {
      if (!VALID_ROLES.has(req.body.role)) {
        return res.status(400).json({ error: "Invalid role" });
      }
      if (user.id === req.user.id && req.body.role !== "admin") {
        return res.status(400).json({ error: "Admins cannot demote their own active account" });
      }
      user.role = req.body.role;
    }

    if (req.body.isActive !== undefined) {
      if (user.id === req.user.id && !Boolean(req.body.isActive)) {
        return res.status(400).json({ error: "Admins cannot deactivate their own active account" });
      }
      user.isActive = Boolean(req.body.isActive);
    }

    if (req.body.password !== undefined) {
      const password = String(req.body.password);
      if (password.length < 8) {
        return res.status(400).json({ error: "Password must be at least 8 characters" });
      }
      user.passwordHash = await bcrypt.hash(password, 10);
    }

    user.updatedAt = new Date().toISOString();
    return res.json({ user: sanitizeUser(user) });
  } catch (err) {
    return next(err);
  }
});

// DELETE /api/users/:id (Admin delete user)
router.delete("/:id", authorize("admin"), async (req, res, next) => {
  try {
    if (req.params.id === req.user.id) {
      return res.status(400).json({ error: "Admins cannot delete their own active account" });
    }

    if (isDBConnected()) {
      const deleted = await User.findOneAndDelete({ id: req.params.id });
      if (!deleted) return res.status(404).json({ error: "User not found" });
      return res.status(204).send();
    }

    const index = users.findIndex((u) => u.id === req.params.id);
    if (index === -1) return res.status(404).json({ error: "User not found" });

    users.splice(index, 1);
    return res.status(204).send();
  } catch (err) {
    return next(err);
  }
});

module.exports = router;
