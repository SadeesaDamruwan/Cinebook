const crypto = require("crypto");
const express = require("express");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const rateLimit = require("express-rate-limit");
const {
  users,
  passwordResetTokens,
  hashToken,
  sanitizeUser,
} = require("../store");
const { isDBConnected } = require("../db");
const User = require("../models/User");
const { getJwtSecret } = require("../config/security");
const { sendWelcomeEmail, sendPasswordResetEmail } = require("../services/email");

const router = express.Router();
const CLIENT_URL = process.env.CLIENT_URL || "http://localhost:5173";
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 30,
  standardHeaders: true,
  legacyHeaders: false,
  skip: () => process.env.NODE_ENV === "test",
});

function signToken(user) {
  return jwt.sign(
    { sub: user.id, role: user.role, email: user.email },
    getJwtSecret(),
    { expiresIn: process.env.JWT_EXPIRES_IN || "1d" }
  );
}

// POST /api/auth/register
router.post("/register", authLimiter, async (req, res, next) => {
  try {
    const name = String(req.body.name || "").trim();
    const email = String(req.body.email || "").trim().toLowerCase();
    const password = String(req.body.password || "");

    if (!name || !EMAIL_REGEX.test(email) || password.length < 8) {
      return res.status(400).json({
        error:
          "Name, valid email, and a password of at least 8 characters are required",
      });
    }

    const passwordHash = await bcrypt.hash(password, 10);

    if (isDBConnected()) {
      const existing = await User.findOne({ email });
      if (existing) {
        return res.status(409).json({ error: "Email is already registered" });
      }
      const created = await User.create({
        id: crypto.randomUUID(),
        name,
        email,
        passwordHash,
        role: "customer",
        isActive: true,
      });
      const safeUser = created.toJSON();
      sendWelcomeEmail(safeUser).catch(() => {});
      return res.status(201).json({ token: signToken(safeUser), user: safeUser });
    }

    if (users.some((u) => u.email === email)) {
      return res.status(409).json({ error: "Email is already registered" });
    }

    const now = new Date().toISOString();
    const newUser = {
      id: crypto.randomUUID(),
      name,
      email,
      passwordHash,
      role: "customer",
      isActive: true,
      createdAt: now,
      updatedAt: now,
    };

    users.push(newUser);
    const safeNewUser = sanitizeUser(newUser);
    sendWelcomeEmail(safeNewUser).catch(() => {});
    return res.status(201).json({
      token: signToken(newUser),
      user: safeNewUser,
    });
  } catch (err) {
    return next(err);
  }
});

// POST /api/auth/login
router.post("/login", authLimiter, async (req, res, next) => {
  try {
    const email = String(req.body.email || "").trim().toLowerCase();
    const password = String(req.body.password || "");

    if (isDBConnected()) {
      const dbUser = await User.findOne({ email });
      if (!dbUser) {
        return res.status(401).json({ error: "Invalid email or password" });
      }
      const matches = await bcrypt.compare(password, dbUser.passwordHash);
      if (!matches) {
        return res.status(401).json({ error: "Invalid email or password" });
      }
      if (!dbUser.isActive) {
        return res.status(403).json({ error: "Account is suspended" });
      }
      const safeUser = dbUser.toJSON();
      return res.json({ token: signToken(safeUser), user: safeUser });
    }

    const user = users.find((u) => u.email === email);
    if (!user) {
      return res.status(401).json({ error: "Invalid email or password" });
    }

    const passwordMatches = await bcrypt.compare(password, user.passwordHash);
    if (!passwordMatches) {
      return res.status(401).json({ error: "Invalid email or password" });
    }

    if (!user.isActive) {
      return res.status(403).json({ error: "Account is suspended" });
    }

    return res.json({
      token: signToken(user),
      user: sanitizeUser(user),
    });
  } catch (err) {
    return next(err);
  }
});

// POST /api/auth/forgot-password
router.post("/forgot-password", authLimiter, async (req, res, next) => {
  try {
    const email = String(req.body.email || "").trim().toLowerCase();
    const user = isDBConnected()
      ? await User.findOne({ email })
      : users.find((u) => u.email === email);

    const genericResponse = {
      message:
        "If an account exists for that email, a password reset link has been sent.",
    };

    if (!user) {
      return res.json(genericResponse);
    }

    const rawToken = crypto.randomBytes(32).toString("hex");
    const tokenHash = hashToken(rawToken);

    passwordResetTokens.set(tokenHash, {
      userId: user.id,
      expiresAt: Date.now() + 15 * 60 * 1000,
      used: false,
    });

    // Send password reset email via Gmail SMTP (and log in local dev if SMTP not configured)
    sendPasswordResetEmail(user, rawToken).catch(() => {});
    if (process.env.NODE_ENV !== "production" && process.env.NODE_ENV !== "test") {
      console.info(
        `[Password Reset] ${user.email}: ${CLIENT_URL}/reset-password?token=${rawToken}`
      );
    }

    return res.json(genericResponse);
  } catch (err) {
    return next(err);
  }
});

// POST /api/auth/reset-password
router.post("/reset-password", authLimiter, async (req, res, next) => {
  try {
    const token = String(req.body.token || "");
    const newPassword = String(req.body.newPassword || "");

    if (!token || newPassword.length < 8) {
      return res.status(400).json({
        error:
          "Valid reset token and a new password of at least 8 characters are required",
      });
    }

    const tokenHash = hashToken(token);
    const record = passwordResetTokens.get(tokenHash);

    if (!record || record.used || record.expiresAt < Date.now()) {
      return res.status(400).json({ error: "Reset token is invalid or expired" });
    }

    const passwordHash = await bcrypt.hash(newPassword, 10);

    if (isDBConnected()) {
      const dbUser = await User.findOne({ id: record.userId });
      if (!dbUser) {
        return res.status(404).json({ error: "User not found" });
      }
      dbUser.passwordHash = passwordHash;
      await dbUser.save();
      record.used = true;
      return res.json({ message: "Password has been reset successfully" });
    }

    const user = users.find((u) => u.id === record.userId);
    if (!user) {
      return res.status(404).json({ error: "User not found" });
    }

    user.passwordHash = passwordHash;
    user.updatedAt = new Date().toISOString();
    record.used = true;

    return res.json({ message: "Password has been reset successfully" });
  } catch (err) {
    return next(err);
  }
});

module.exports = router;
