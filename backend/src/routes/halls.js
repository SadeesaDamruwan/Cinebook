const crypto = require("crypto");
const express = require("express");
const { halls, showtimes } = require("../store");
const { authenticate, authorize } = require("../middleware/auth");
const { saveDoc, deleteDoc } = require("../services/persistence");

const router = express.Router();

// GET /api/halls
router.get("/", (req, res) => {
  return res.json({ halls });
});

// GET /api/halls/:id
router.get("/:id", (req, res) => {
  const hall = halls.find((h) => h.id === req.params.id);
  if (!hall) {
    return res.status(404).json({ error: "Hall not found" });
  }
  return res.json({ hall });
});

// POST /api/halls (Admin / Moderator)
router.post("/", authenticate, authorize("admin", "moderator"), (req, res) => {
  const name = String(req.body.name || "").trim();
  const format = String(req.body.format || "Standard 2D").trim();
  const basePrice = Number(req.body.basePrice ?? 2000.0);
  const cols = Number(req.body.cols ?? 10);
  const rows = Array.isArray(req.body.rows) && req.body.rows.length > 0
    ? req.body.rows.map((r) => String(r).trim().toUpperCase()).filter(Boolean)
    : ["A", "B", "C", "D", "E"];

  if (!name || Number.isNaN(basePrice) || basePrice <= 0 || Number.isNaN(cols) || cols < 1) {
    return res.status(400).json({
      error: "Hall name, positive basePrice, and valid cols/rows are required",
    });
  }

  const hall = {
    id: `h-${crypto.randomUUID().slice(0, 6)}`,
    name,
    format,
    priceMultiplier: Number(req.body.priceMultiplier ?? 1.0),
    basePrice,
    vipPrice: Number(req.body.vipPrice ?? basePrice + 1000),
    boxPrice: Number(req.body.boxPrice ?? basePrice * 2.5),
    rows,
    cols: Math.min(20, Math.round(cols)),
    vipRows: Array.isArray(req.body.vipRows)
      ? req.body.vipRows.map((r) => String(r).trim().toUpperCase()).filter(Boolean)
      : [],
    coupleBoxes: Array.isArray(req.body.coupleBoxes)
      ? req.body.coupleBoxes.map((b) => String(b).trim().toUpperCase()).filter(Boolean)
      : ["BOX1", "BOX2", "BOX3"],
    bookedSeats: [],
    blockedSeats: Array.isArray(req.body.blockedSeats)
      ? req.body.blockedSeats.map((s) => String(s).trim().toUpperCase()).filter(Boolean)
      : [],
  };

  halls.push(hall);
  saveDoc("halls", hall);
  return res.status(201).json({ hall });
});

// PATCH /api/halls/:id (Admin / Moderator)
router.patch("/:id", authenticate, authorize("admin", "moderator"), (req, res) => {
  const hall = halls.find((h) => h.id === req.params.id);
  if (!hall) {
    return res.status(404).json({ error: "Hall not found" });
  }

  if (req.body.name !== undefined) {
    const name = String(req.body.name).trim();
    if (!name) return res.status(400).json({ error: "Hall name cannot be empty" });
    hall.name = name;
  }

  if (req.body.format !== undefined) {
    hall.format = String(req.body.format).trim();
  }

  if (req.body.basePrice !== undefined) {
    const basePrice = Number(req.body.basePrice);
    if (Number.isNaN(basePrice) || basePrice <= 0) {
      return res.status(400).json({ error: "basePrice must be a positive number" });
    }
    hall.basePrice = basePrice;
  }

  if (req.body.vipPrice !== undefined) {
    const vipPrice = Number(req.body.vipPrice);
    if (Number.isNaN(vipPrice) || vipPrice <= 0) {
      return res.status(400).json({ error: "vipPrice must be a positive number" });
    }
    hall.vipPrice = vipPrice;
  }

  if (req.body.boxPrice !== undefined) {
    const boxPrice = Number(req.body.boxPrice);
    if (Number.isNaN(boxPrice) || boxPrice <= 0) {
      return res.status(400).json({ error: "boxPrice must be a positive number" });
    }
    hall.boxPrice = boxPrice;
  }

  if (req.body.coupleBoxes !== undefined && Array.isArray(req.body.coupleBoxes)) {
    hall.coupleBoxes = req.body.coupleBoxes
      .map((b) => String(b).trim().toUpperCase())
      .filter(Boolean);
  }

  if (req.body.rows !== undefined && Array.isArray(req.body.rows)) {
    hall.rows = req.body.rows.map((r) => String(r).trim().toUpperCase()).filter(Boolean);
  }

  if (req.body.cols !== undefined) {
    const cols = Number(req.body.cols);
    if (!Number.isNaN(cols) && cols >= 1 && cols <= 20) {
      hall.cols = Math.round(cols);
    }
  }

  if (req.body.vipRows !== undefined && Array.isArray(req.body.vipRows)) {
    hall.vipRows = req.body.vipRows.map((r) => String(r).trim().toUpperCase()).filter(Boolean);
  }

  if (req.body.blockedSeats !== undefined && Array.isArray(req.body.blockedSeats)) {
    hall.blockedSeats = req.body.blockedSeats.map((s) => String(s).trim().toUpperCase()).filter(Boolean);
  }

  saveDoc("halls", hall);
  return res.json({ hall });
});

// PATCH /api/halls/:id/layout (Admin / Moderator: Seat layout updates)
router.patch("/:id/layout", authenticate, authorize("admin", "moderator"), (req, res) => {
  const hall = halls.find((h) => h.id === req.params.id);
  if (!hall) {
    return res.status(404).json({ error: "Hall not found" });
  }

  if (Array.isArray(req.body.blockedSeats)) {
    hall.blockedSeats = Array.from(
      new Set(req.body.blockedSeats.map((s) => String(s).trim().toUpperCase()).filter(Boolean))
    );
  }
  if (Array.isArray(req.body.vipRows)) {
    hall.vipRows = Array.from(
      new Set(req.body.vipRows.map((r) => String(r).trim().toUpperCase()).filter(Boolean))
    );
  }
  if (Array.isArray(req.body.rows) && req.body.rows.length > 0) {
    hall.rows = req.body.rows.map((r) => String(r).trim().toUpperCase()).filter(Boolean);
  }
  if (req.body.cols !== undefined) {
    const cols = Number(req.body.cols);
    if (!Number.isNaN(cols) && cols >= 1 && cols <= 20) {
      hall.cols = Math.round(cols);
    }
  }

  saveDoc("halls", hall);
  return res.json({ hall });
});

// DELETE /api/halls/:id (Admin / Moderator)
router.delete("/:id", authenticate, authorize("admin", "moderator"), (req, res) => {
  const index = halls.findIndex((h) => h.id === req.params.id);
  if (index === -1) {
    return res.status(404).json({ error: "Hall not found" });
  }

  const [removed] = halls.splice(index, 1);
  deleteDoc("halls", removed.id);

  for (let i = showtimes.length - 1; i >= 0; i -= 1) {
    if (showtimes[i].hallId === removed.id) {
      const [removedSlot] = showtimes.splice(i, 1);
      deleteDoc("showtimes", removedSlot.id);
    }
  }

  return res.status(204).send();
});

module.exports = router;
