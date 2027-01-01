const crypto = require("crypto");
const express = require("express");
const { notifications } = require("../store");
const { authenticate, authorize } = require("../middleware/auth");
const { broadcast } = require("../realtime");
const { saveDoc, deleteDoc } = require("../services/persistence");

const router = express.Router();

router.use(authenticate);

function isVisibleToUser(notification, userId) {
  return notification.userId === null || notification.userId === undefined || notification.userId === userId;
}

function serializeNotification(notification, userId) {
  const readBy = Array.isArray(notification.readBy) ? notification.readBy : [];
  return {
    id: notification.id,
    title: notification.title,
    message: notification.message,
    time: notification.time,
    unread: !readBy.includes(userId),
    type: notification.type,
    createdAt: notification.createdAt,
  };
}

// GET /api/notifications (Authenticated: global announcements + user's own private notifications)
router.get("/", (req, res) => {
  const unreadOnly = String(req.query.unreadOnly || "") === "true";
  const visible = notifications
    .filter((n) => isVisibleToUser(n, req.user.id))
    .map((n) => serializeNotification(n, req.user.id));

  const result = unreadOnly ? visible.filter((n) => n.unread) : visible;
  return res.json({ notifications: result });
});

// POST /api/notifications (Admin / Moderator: creates & broadcasts live via WebSocket)
router.post("/", authorize("admin", "moderator"), (req, res) => {
  const title = String(req.body.title || "").trim();
  const message = String(req.body.message || "").trim();
  const type = String(req.body.type || "promo").trim();

  if (!title || !message) {
    return res.status(400).json({ error: "title and message are required" });
  }

  const notification = {
    id: `n-${crypto.randomUUID().slice(0, 8)}`,
    userId: null,
    title,
    message,
    time: "Just now",
    readBy: [],
    type,
    createdAt: new Date().toISOString(),
  };

  notifications.unshift(notification);
  saveDoc("notifications", notification);
  const publicView = serializeNotification(notification, req.user.id);
  broadcast("announcement", { ...publicView, unread: true });

  return res.status(201).json({ notification: publicView });
});

// PATCH /api/notifications/read-all (Per-user read state)
router.patch("/read-all", (req, res) => {
  for (const n of notifications) {
    if (!isVisibleToUser(n, req.user.id)) continue;
    if (!Array.isArray(n.readBy)) n.readBy = [];
    if (!n.readBy.includes(req.user.id)) {
      n.readBy.push(req.user.id);
      saveDoc("notifications", n);
    }
  }
  const result = notifications
    .filter((n) => isVisibleToUser(n, req.user.id))
    .map((n) => serializeNotification(n, req.user.id));
  return res.json({ notifications: result });
});

// PATCH /api/notifications/:id/read (Per-user read state)
router.patch("/:id/read", (req, res) => {
  const notification = notifications.find((n) => n.id === req.params.id);
  if (!notification || !isVisibleToUser(notification, req.user.id)) {
    return res.status(404).json({ error: "Notification not found" });
  }
  if (!Array.isArray(notification.readBy)) notification.readBy = [];
  if (!notification.readBy.includes(req.user.id)) {
    notification.readBy.push(req.user.id);
    saveDoc("notifications", notification);
  }
  return res.json({ notification: serializeNotification(notification, req.user.id) });
});

// DELETE /api/notifications/:id (Admin / Moderator)
router.delete("/:id", authorize("admin", "moderator"), (req, res) => {
  const index = notifications.findIndex((n) => n.id === req.params.id);
  if (index === -1) {
    return res.status(404).json({ error: "Notification not found" });
  }
  const [removed] = notifications.splice(index, 1);
  deleteDoc("notifications", removed.id);
  return res.status(204).send();
});

module.exports = router;
