const crypto = require("crypto");
const express = require("express");
const { users, reports } = require("../store");
const { authenticate, authorize } = require("../middleware/auth");
const { isDBConnected } = require("../db");
const User = require("../models/User");
const { saveDoc } = require("../services/persistence");

const router = express.Router();
const VALID_STATUSES = new Set(["open", "in_review", "resolved", "dismissed"]);

router.use(authenticate);

// POST /api/reports (accepts target user ID or email)
router.post("/", async (req, res, next) => {
  try {
    const rawTarget = String(req.body.reportedUserId || "").trim();
    const reason = String(req.body.reason || "").trim();
    const details = String(req.body.details || "").trim();

    if (!rawTarget || !reason) {
      return res.status(400).json({ error: "Target user email or ID and reason are required" });
    }

    const lowered = rawTarget.toLowerCase();
    let targetUser = null;
    if (isDBConnected()) {
      const dbUser = await User.findOne({ $or: [{ id: rawTarget }, { email: lowered }] });
      targetUser = dbUser ? dbUser.toJSON() : null;
    }
    if (!targetUser) {
      targetUser = users.find((u) => u.id === rawTarget || u.email === lowered) || null;
    }

    if (!targetUser) {
      return res.status(404).json({ error: "Reported user not found" });
    }

    if (targetUser.id === req.user.id) {
      return res.status(400).json({ error: "You cannot report your own account" });
    }

    const now = new Date().toISOString();
    const report = {
      id: crypto.randomUUID(),
      reporterId: req.user.id,
      reportedUserId: targetUser.id,
      reportedUserEmail: targetUser.email,
      reason,
      details,
      status: "open",
      moderatorNote: "",
      createdAt: now,
      updatedAt: now,
    };

    reports.push(report);
    await saveDoc("reports", report);
    return res.status(201).json({ report });
  } catch (err) {
    return next(err);
  }
});

// GET /api/reports/mine
router.get("/mine", (req, res) => {
  const mine = reports.filter((r) => r.reporterId === req.user.id);
  return res.json({ reports: mine });
});

// GET /api/reports (Admin / Moderator)
router.get("/", authorize("admin", "moderator"), (req, res) => {
  const { status } = req.query;
  const filtered = status ? reports.filter((r) => r.status === status) : reports;
  return res.json({ reports: filtered });
});

// PATCH /api/reports/:id (Admin / Moderator)
router.patch("/:id", authorize("admin", "moderator"), (req, res) => {
  const report = reports.find((r) => r.id === req.params.id);
  if (!report) {
    return res.status(404).json({ error: "Report not found" });
  }

  if (req.body.status !== undefined) {
    if (!VALID_STATUSES.has(req.body.status)) {
      return res.status(400).json({ error: "Invalid report status" });
    }
    report.status = req.body.status;
  }

  if (req.body.moderatorNote !== undefined) {
    report.moderatorNote = String(req.body.moderatorNote).trim();
  }

  report.reviewedBy = req.user.id;
  report.updatedAt = new Date().toISOString();
  saveDoc("reports", report);
  return res.json({ report });
});

module.exports = router;