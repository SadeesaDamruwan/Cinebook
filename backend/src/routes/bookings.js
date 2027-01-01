const crypto = require("crypto");
const express = require("express");
const rateLimit = require("express-rate-limit");
const {
  halls,
  movies,
  bookings,
  promoCodes,
  seatLocks,
  notifications,
} = require("../store");
const { authenticate, authorize } = require("../middleware/auth");
const { broadcast, sendToUser } = require("../realtime");
const { isDBConnected } = require("../db");
const Movie = require("../models/Movie");
const { isTmdbConfigured, fetchTmdbMovieDetails } = require("../services/tmdb");
const {
  isStripeConfigured,
  createCheckoutSession,
  retrieveCheckoutSession,
  createRefund,
} = require("../services/stripe");
const { saveDoc, deleteDoc } = require("../services/persistence");
const { sendBookingETicketEmail } = require("../services/email");

const router = express.Router();
const CLIENT_URL = process.env.CLIENT_URL || "http://localhost:5173";
const DEFAULT_CINEMA = "CineBook Downtown IMAX";
const PENDING_CHECKOUT_TTL_MS = 30 * 60 * 1000;
const pendingCheckouts = new Map(); // stripeSessionId -> booking draft + createdAt

function purgeExpiredPendingCheckouts() {
  const now = Date.now();
  for (const [id, entry] of pendingCheckouts.entries()) {
    if (!entry || now - (entry.createdAt || 0) > PENDING_CHECKOUT_TTL_MS) {
      pendingCheckouts.delete(id);
    }
  }
}

const BOOKING_FEE = 250.0;
const VIP_SEAT_SURCHARGE = 750.0;
const SEAT_LOCK_TTL_MS = 5 * 60 * 1000; // 5 minutes
const MAX_SEATS_PER_REQUEST = 10;
const VALID_BOOKING_STATUSES = new Set(["Confirmed", "Completed", "Cancelled"]);

const seatLockLimiter = rateLimit({
  windowMs: 5 * 60 * 1000,
  max: 60,
  standardHeaders: true,
  legacyHeaders: false,
  skip: () => process.env.NODE_ENV === "test",
});

const bookingLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 30,
  standardHeaders: true,
  legacyHeaders: false,
  skip: () => process.env.NODE_ENV === "test",
});

function isStaff(user) {
  return user && (user.role === "admin" || user.role === "moderator");
}

function canAccessBooking(user, booking) {
  if (!user || !booking) return false;
  if (isStaff(user)) return true;
  if (booking.userId && booking.userId === user.id) return true;
  if (booking.customerEmail && booking.customerEmail === user.email) return true;
  return false;
}

function normalizeCinema(cinemaName) {
  return String(cinemaName || DEFAULT_CINEMA).trim() || DEFAULT_CINEMA;
}

function makeLockKey(hallId, date, time, seat, cinemaName = DEFAULT_CINEMA) {
  return `${normalizeCinema(cinemaName)}|${hallId}|${date}|${time}|${String(seat).trim().toUpperCase()}`;
}

function purgeExpiredLocks() {
  const now = Date.now();
  for (const [key, entry] of seatLocks.entries()) {
    if (!entry || entry.expiresAt <= now) {
      seatLocks.delete(key);
    }
  }
}

function getScreeningBookedSeats(hallId, hallName, date, time, cinemaName = DEFAULT_CINEMA) {
  const targetCinema = normalizeCinema(cinemaName);
  const set = new Set();
  for (const b of bookings) {
    if (b.status === "Cancelled") continue;
    const sameCinema = normalizeCinema(b.cinemaName) === targetCinema;
    const sameHall =
      b.hallId === hallId || (hallName && b.hallName === hallName);
    const sameSlot = b.date === date && b.time === time;
    if (sameCinema && sameHall && sameSlot) {
      for (const s of b.seats || []) {
        set.add(String(s).toUpperCase());
      }
    }
  }
  return Array.from(set);
}

function isValidSeatForHall(hallObj, seat) {
  if (!hallObj || !Array.isArray(hallObj.rows)) return false;
  const normalized = String(seat).trim().toUpperCase();
  if (
    Array.isArray(hallObj.coupleBoxes) &&
    hallObj.coupleBoxes.map((b) => String(b).toUpperCase()).includes(normalized)
  ) {
    return true;
  }
  const match = normalized.match(/^([A-Z]+)(\d+)$/);
  if (!match) return false;
  const row = match[1];
  const colStr = match[2];
  const col = Number(colStr);
  if (!hallObj.rows.includes(row)) return false;
  if (!Number.isInteger(col) || col < 1 || col > Number(hallObj.cols || 0)) {
    return false;
  }
  if (String(col) !== colStr) return false;
  return true;
}

function generateBookingId() {
  for (let attempt = 0; attempt < 20; attempt += 1) {
    const candidate = `CB-${crypto.randomInt(100000, 1000000)}`;
    if (!bookings.some((b) => b.id === candidate)) {
      return candidate;
    }
  }
  return `CB-${crypto.randomUUID().slice(0, 8).toUpperCase()}`;
}

function getActiveLocksForScreening(hallId, date, time, cinemaName = DEFAULT_CINEMA) {
  purgeExpiredLocks();
  const prefix = `${normalizeCinema(cinemaName)}|${hallId}|${date}|${time}|`;
  const locked = [];
  for (const [key, entry] of seatLocks.entries()) {
    if (key.startsWith(prefix)) {
      locked.push({
        seat: key.slice(prefix.length),
        holderId: entry.holderId,
        expiresAt: entry.expiresAt,
      });
    }
  }
  return locked;
}

function computeSubtotal(hallObj, seats) {
  if (!hallObj) return seats.length * 2000.0;
  const vipRows = new Set(hallObj.vipRows || []);
  const coupleBoxes = new Set(
    (hallObj.coupleBoxes || []).map((b) => String(b).toUpperCase())
  );
  const basePrice = Number(hallObj.basePrice || 2000.0);
  const vipPrice = Number(hallObj.vipPrice || basePrice + VIP_SEAT_SURCHARGE);
  const boxPrice = Number(hallObj.boxPrice || basePrice * 2.5);

  return seats.reduce((sum, seat) => {
    const normalized = String(seat).trim().toUpperCase();
    if (coupleBoxes.has(normalized)) {
      return sum + boxPrice;
    }
    const row = normalized.charAt(0);
    const isVip = vipRows.has(row);
    return sum + (isVip ? vipPrice : basePrice);
  }, 0);
}

function findPromo(code) {
  const normalized = String(code || "").trim().toUpperCase();
  if (!normalized) return null;
  return promoCodes.find((p) => p.code === normalized && p.active) || null;
}

function simulatePayment(payment) {
  if (!payment || typeof payment !== "object") {
    return { ok: true, transactionId: `TXN-${crypto.randomUUID().slice(0, 8).toUpperCase()}` };
  }
  const card = String(payment.cardNumber || "").replace(/\s+/g, "");
  if (card && card.length < 4) {
    return { ok: false, error: "Invalid payment card number" };
  }
  if (payment.simulateFailure === true) {
    return { ok: false, error: "Simulated payment declined by issuer" };
  }
  return {
    ok: true,
    transactionId: `TXN-${crypto.randomUUID().slice(0, 8).toUpperCase()}`,
  };
}

// POST /api/bookings/promo/validate
router.post("/promo/validate", (req, res) => {
  const code = String(req.body.code || "").trim().toUpperCase();
  const subtotal = Number(req.body.subtotal || 0);
  const promo = findPromo(code);

  if (!promo) {
    return res.status(404).json({
      valid: false,
      error: "Invalid or expired promo code",
    });
  }

  const discountAmount = Number(
    ((subtotal * promo.discountPercent) / 100).toFixed(2)
  );
  const total = Math.max(0, Number((subtotal + BOOKING_FEE - discountAmount).toFixed(2)));

  return res.json({
    valid: true,
    code: promo.code,
    description: promo.description,
    discountPercent: promo.discountPercent,
    discountAmount,
    bookingFee: BOOKING_FEE,
    total,
  });
});

// GET /api/bookings/seats/status?hallId=&date=&time=&cinemaName=
router.get("/seats/status", (req, res) => {
  const hallId = String(req.query.hallId || "").trim();
  const cinemaName = normalizeCinema(req.query.cinemaName);
  const date = String(req.query.date || "").trim();
  const time = String(req.query.time || "").trim();

  const hallObj = halls.find((h) => h.id === hallId);
  if (!hallObj) {
    return res.status(404).json({ error: "Hall not found" });
  }

  const bookedSeats = getScreeningBookedSeats(
    hallObj.id,
    hallObj.name,
    date,
    time,
    cinemaName
  );
  const blockedSeats = (hallObj.blockedSeats || []).map((s) => s.toUpperCase());
  const lockedSeats = getActiveLocksForScreening(hallObj.id, date, time, cinemaName);

  return res.json({
    cinemaName,
    hallId: hallObj.id,
    date,
    time,
    bookedSeats,
    blockedSeats,
    lockedSeats,
  });
});

// POST /api/bookings/seats/lock (Live seat locking over WebSocket)
router.post("/seats/lock", authenticate, seatLockLimiter, (req, res) => {
  const hallId = String(req.body.hallId || "").trim();
  const cinemaName = normalizeCinema(req.body.cinemaName);
  const date = String(req.body.date || "").trim();
  const time = String(req.body.time || "").trim();
  const holderId = req.user.id;
  const seats = Array.isArray(req.body.seats)
    ? Array.from(
        new Set(req.body.seats.map((s) => String(s).trim().toUpperCase()).filter(Boolean))
      )
    : [];

  if (!hallId || !date || !time || seats.length === 0) {
    return res.status(400).json({
      error: "hallId, date, time, and non-empty seats array are required",
    });
  }

  if (seats.length > MAX_SEATS_PER_REQUEST) {
    return res.status(400).json({
      error: `Cannot lock more than ${MAX_SEATS_PER_REQUEST} seats at once`,
    });
  }

  const hallObj = halls.find((h) => h.id === hallId);
  if (!hallObj) {
    return res.status(404).json({ error: "Hall not found" });
  }

  purgeExpiredLocks();
  const booked = new Set(
    getScreeningBookedSeats(hallObj.id, hallObj.name, date, time, cinemaName)
  );
  const blocked = new Set((hallObj.blockedSeats || []).map((s) => s.toUpperCase()));

  for (const seat of seats) {
    if (!isValidSeatForHall(hallObj, seat)) {
      return res.status(400).json({
        error: `Invalid seat "${seat}" for ${hallObj.name}`,
        seat,
      });
    }
    if (blocked.has(seat)) {
      return res.status(409).json({
        error: `Seat ${seat} is blocked for maintenance`,
        seat,
      });
    }
    if (booked.has(seat)) {
      return res.status(409).json({
        error: `Seat ${seat} is already booked`,
        seat,
      });
    }
    const existingLock = seatLocks.get(makeLockKey(hallId, date, time, seat, cinemaName));
    if (existingLock && existingLock.holderId !== holderId) {
      return res.status(409).json({
        error: `Seat ${seat} is currently held by another viewer`,
        seat,
      });
    }
  }

  const expiresAt = Date.now() + SEAT_LOCK_TTL_MS;
  for (const seat of seats) {
    seatLocks.set(makeLockKey(hallId, date, time, seat, cinemaName), {
      holderId,
      expiresAt,
    });
  }

  const lockedSeats = getActiveLocksForScreening(hallId, date, time, cinemaName);
  broadcast("seat_lock_update", { cinemaName, hallId, date, time, lockedSeats });

  return res.json({ locked: seats, expiresAt, lockedSeats });
});

// POST /api/bookings/seats/unlock
router.post("/seats/unlock", authenticate, seatLockLimiter, (req, res) => {
  const hallId = String(req.body.hallId || "").trim();
  const cinemaName = normalizeCinema(req.body.cinemaName);
  const date = String(req.body.date || "").trim();
  const time = String(req.body.time || "").trim();
  const holderId = req.user.id;
  const seats = Array.isArray(req.body.seats)
    ? req.body.seats.map((s) => String(s).trim().toUpperCase()).filter(Boolean)
    : [];

  if (!hallId || !date || !time) {
    return res.status(400).json({
      error: "hallId, date, and time are required",
    });
  }

  for (const seat of seats) {
    const key = makeLockKey(hallId, date, time, seat, cinemaName);
    const existing = seatLocks.get(key);
    if (existing && (existing.holderId === holderId || isStaff(req.user))) {
      seatLocks.delete(key);
    }
  }

  const lockedSeats = getActiveLocksForScreening(hallId, date, time, cinemaName);
  broadcast("seat_lock_update", { cinemaName, hallId, date, time, lockedSeats });

  return res.json({ unlocked: seats, lockedSeats });
});

// GET /api/bookings/reports/revenue (Admin / Moderator)
router.get(
  "/reports/revenue",
  authenticate,
  authorize("admin", "moderator"),
  (req, res) => {
    let grossRevenue = 0;
    let refundedAmount = 0;
    let totalTickets = 0;
    let confirmedCount = 0;
    let completedCount = 0;
    let cancelledCount = 0;
    const byMovie = {};

    for (const b of bookings) {
      const amount = Number(b.total) || 0;
      const ticketCount = Array.isArray(b.seats) ? b.seats.length : 0;

      if (b.status === "Cancelled") {
        refundedAmount += amount;
        cancelledCount += 1;
        continue;
      }

      grossRevenue += amount;
      totalTickets += ticketCount;
      if (b.status === "Confirmed") confirmedCount += 1;
      if (b.status === "Completed") completedCount += 1;

      const key = b.movieTitle || b.movieId || "Unknown";
      if (!byMovie[key]) {
        byMovie[key] = { movieTitle: key, revenue: 0, tickets: 0, bookings: 0 };
      }
      byMovie[key].revenue = Number((byMovie[key].revenue + amount).toFixed(2));
      byMovie[key].tickets += ticketCount;
      byMovie[key].bookings += 1;
    }

    return res.json({
      summary: {
        grossRevenue: Number(grossRevenue.toFixed(2)),
        refundedAmount: Number(refundedAmount.toFixed(2)),
        netRevenue: Number(grossRevenue.toFixed(2)),
        totalBookings: bookings.length,
        confirmedCount,
        completedCount,
        cancelledCount,
        totalTickets,
      },
      byMovie: Object.values(byMovie).sort((a, b) => b.revenue - a.revenue),
    });
  }
);

// GET /api/bookings (Admin/Moderator: all, Customer: own)
router.get("/", authenticate, (req, res) => {
  const isStaff = req.user.role === "admin" || req.user.role === "moderator";
  if (isStaff) {
    return res.json({ bookings });
  }
  const own = bookings.filter(
    (b) => b.userId === req.user.id || b.customerEmail === req.user.email
  );
  return res.json({ bookings: own });
});

// GET /api/bookings/:id (Owner or Admin / Moderator)
router.get("/:id", authenticate, (req, res) => {
  const booking = bookings.find((b) => b.id === req.params.id);
  if (!booking) {
    return res.status(404).json({ error: "Booking not found" });
  }
  if (!canAccessBooking(req.user, booking)) {
    return res.status(403).json({ error: "Forbidden: you cannot access this booking" });
  }
  return res.json({ booking });
});

// POST /api/bookings/checkout-session (Create real Stripe Checkout Session)
router.post("/checkout-session", authenticate, bookingLimiter, async (req, res, next) => {
  try {
    if (!isStripeConfigured()) {
      return res.status(503).json({
        error: "Stripe payment gateway is not configured on the server",
      });
    }

    const movieId = String(req.body.movieId || "").trim();
    const hallId = String(req.body.hallId || "").trim();
    const cinemaName = String(req.body.cinemaName || "CineBook Downtown IMAX").trim();
    const date = String(req.body.date || "").trim();
    const time = String(req.body.time || "").trim();
    const holderId = req.user.id;
    const customerName = String(req.body.customerName || req.user.name || "Customer").trim();
    const customerEmail = String(req.user.email || "").trim().toLowerCase();
    const seats = Array.isArray(req.body.seats)
      ? Array.from(
          new Set(req.body.seats.map((s) => String(s).trim().toUpperCase()).filter(Boolean))
        )
      : [];

    if (!movieId || !hallId || !date || !time || seats.length === 0) {
      return res.status(400).json({
        error: "movieId, hallId, date, time, and at least one seat are required",
      });
    }

    if (seats.length > MAX_SEATS_PER_REQUEST) {
      return res.status(400).json({
        error: `Cannot book more than ${MAX_SEATS_PER_REQUEST} seats per booking`,
      });
    }

    let movieObj = movies.find((m) => m.id === movieId);
    if (!movieObj && isDBConnected()) {
      const dbMovie = await Movie.findOne({ id: movieId });
      if (dbMovie) {
        movieObj = dbMovie.toJSON();
        movies.push(movieObj);
      }
    }
    if (!movieObj && movieId.startsWith("tmdb-") && isTmdbConfigured()) {
      const tmdbId = Number(movieId.slice(5));
      if (Number.isInteger(tmdbId) && tmdbId > 0) {
        movieObj = await fetchTmdbMovieDetails(tmdbId);
        movies.push(movieObj);
      }
    }
    if (!movieObj) {
      return res.status(404).json({ error: "Movie not found" });
    }

    const hallObj = halls.find((h) => h.id === hallId);
    if (!hallObj) {
      return res.status(404).json({ error: "Hall not found" });
    }

    purgeExpiredLocks();
    purgeExpiredPendingCheckouts();
    const alreadyBooked = new Set(
      getScreeningBookedSeats(hallObj.id, hallObj.name, date, time, cinemaName)
    );
    const blocked = new Set((hallObj.blockedSeats || []).map((s) => s.toUpperCase()));

    for (const seat of seats) {
      if (!isValidSeatForHall(hallObj, seat)) {
        return res.status(400).json({
          error: `Invalid seat "${seat}" for ${hallObj.name}`,
          seat,
        });
      }
      if (blocked.has(seat)) {
        return res.status(409).json({
          error: `Seat ${seat} is blocked for maintenance and cannot be booked`,
          seat,
        });
      }
      if (alreadyBooked.has(seat)) {
        return res.status(409).json({
          error: `Double-booking prevented: Seat ${seat} is already booked`,
          seat,
        });
      }
      const existingLock = seatLocks.get(makeLockKey(hallId, date, time, seat, cinemaName));
      if (existingLock && existingLock.holderId !== holderId) {
        return res.status(409).json({
          error: `Seat ${seat} is currently locked by another customer`,
          seat,
        });
      }
    }

    const subtotal = Number(computeSubtotal(hallObj, seats).toFixed(2));
    const promo = findPromo(req.body.promoCode);
    const discountAmount = promo
      ? Number(((subtotal * promo.discountPercent) / 100).toFixed(2))
      : 0;
    const total = Math.max(
      0,
      Number((subtotal + BOOKING_FEE - discountAmount).toFixed(2))
    );

    const cinemaAndHall = cinemaName ? `${cinemaName} • ${hallObj.name}` : hallObj.name;
    const originBase = String(CLIENT_URL).replace(/\/+$/, "");

    const session = await createCheckoutSession({
      amountLkr: total,
      movieTitle: movieObj.title,
      cinemaAndHall,
      date,
      time,
      seats,
      customerEmail,
      successUrl: `${originBase}/?stripe_session_id={CHECKOUT_SESSION_ID}`,
      cancelUrl: `${originBase}/?stripe_cancelled=1`,
      metadata: {
        userId: req.user.id,
        movieId: movieObj.id,
        hallId: hallObj.id,
        cinemaName,
        date,
        time,
        seats: seats.join(","),
        promoCode: promo ? promo.code : "",
        customerName,
      },
    });

    // Hold seats for 15 minutes while customer completes Stripe Checkout
    const lockExpiresAt = Date.now() + 15 * 60 * 1000;
    for (const seat of seats) {
      seatLocks.set(makeLockKey(hallId, date, time, seat, cinemaName), {
        holderId,
        expiresAt: lockExpiresAt,
      });
    }
    broadcast("seat_lock_update", {
      cinemaName,
      hallId,
      date,
      time,
      lockedSeats: getActiveLocksForScreening(hallId, date, time, cinemaName),
    });

    pendingCheckouts.set(session.id, {
      createdAt: Date.now(),
      userId: req.user.id,
      movieId: movieObj.id,
      movieTitle: movieObj.title,
      hallId: hallObj.id,
      hallName: cinemaAndHall,
      cinemaName,
      date,
      time,
      seats,
      subtotal,
      bookingFee: BOOKING_FEE,
      promoCode: promo ? promo.code : null,
      discountAmount,
      total,
      customerName,
      customerEmail,
    });

    return res.status(201).json({
      sessionId: session.id,
      url: session.url,
      total,
      currency: "LKR",
    });
  } catch (err) {
    return next(err);
  }
});

// POST /api/bookings/checkout-session/confirm (Verify Stripe payment & issue E-Ticket)
router.post("/checkout-session/confirm", authenticate, async (req, res, next) => {
  try {
    const sessionId = String(req.body.sessionId || "").trim();
    if (!sessionId) {
      return res.status(400).json({ error: "sessionId is required" });
    }

    // Idempotency: return existing booking if already confirmed
    const existingBooking = bookings.find((b) => b.stripeSessionId === sessionId);
    if (existingBooking) {
      if (!canAccessBooking(req.user, existingBooking)) {
        return res.status(403).json({ error: "Forbidden: booking belongs to another account" });
      }
      return res.json({ booking: existingBooking });
    }

    const session = await retrieveCheckoutSession(sessionId);
    if (session.payment_status !== "paid") {
      return res.status(402).json({
        error: `Stripe payment not completed (status: ${session.payment_status})`,
      });
    }

    const meta = session.metadata || {};
    const pending = pendingCheckouts.get(sessionId);
    const ownerId = pending?.userId || meta.userId;

    if (ownerId && ownerId !== req.user.id && !isStaff(req.user)) {
      return res.status(403).json({ error: "Forbidden: checkout session belongs to another user" });
    }

    const hallId = pending?.hallId || meta.hallId;
    const cinemaName = normalizeCinema(pending?.cinemaName || meta.cinemaName);
    const date = pending?.date || meta.date;
    const time = pending?.time || meta.time;
    const seats = pending?.seats || String(meta.seats || "").split(",").filter(Boolean);
    const hallObj = halls.find((h) => h.id === hallId);
    const movieId = pending?.movieId || meta.movieId;
    const movieObj = movies.find((m) => m.id === movieId);

    if (!hallId || !date || !time || seats.length === 0) {
      return res.status(400).json({ error: "Checkout session metadata is incomplete" });
    }

    const paymentIntentId =
      typeof session.payment_intent === "string"
        ? session.payment_intent
        : session.payment_intent?.id || null;

    // Race-condition guard: if lock expired during payment and another viewer booked any seat, auto-refund
    const alreadyBooked = new Set(
      getScreeningBookedSeats(hallId, hallObj?.name, date, time, cinemaName)
    );
    const conflictSeat = seats.find((s) => alreadyBooked.has(String(s).toUpperCase()));
    if (conflictSeat) {
      pendingCheckouts.delete(sessionId);
      if (paymentIntentId && isStripeConfigured()) {
        await createRefund(paymentIntentId).catch(() => {});
      }
      return res.status(409).json({
        error: `Seat ${conflictSeat} was booked by another customer while payment was pending. Your Stripe payment has been automatically refunded.`,
      });
    }

    for (const seat of seats) {
      seatLocks.delete(makeLockKey(hallId, date, time, seat, cinemaName));
    }

    const id = generateBookingId();
    const now = new Date().toISOString();

    const total =
      pending?.total !== undefined
        ? pending.total
        : Number(((session.amount_total || 0) / 100).toFixed(2));

    const newBooking = {
      id,
      movieId,
      movieTitle: pending?.movieTitle || movieObj?.title || "Movie Ticket",
      hallId,
      hallName:
        pending?.hallName ||
        (meta.cinemaName && hallObj ? `${meta.cinemaName} • ${hallObj.name}` : hallObj?.name || hallId),
      cinemaName: pending?.cinemaName || meta.cinemaName || "CineBook Downtown IMAX",
      date,
      time,
      seats,
      subtotal: pending?.subtotal ?? total,
      bookingFee: pending?.bookingFee ?? BOOKING_FEE,
      promoCode: pending?.promoCode ?? (meta.promoCode || null),
      discountAmount: pending?.discountAmount ?? 0,
      total,
      paymentMethod: "Stripe",
      paymentStatus: "Paid",
      stripeSessionId: session.id,
      paymentIntentId,
      transactionId: paymentIntentId || session.id,
      status: "Confirmed",
      userId: req.user.id,
      customerName: pending?.customerName || meta.customerName || req.user.name || "Customer",
      customerEmail: pending?.customerEmail || req.user.email,
      createdAt: now,
      updatedAt: now,
    };

    bookings.unshift(newBooking);
    pendingCheckouts.delete(sessionId);
    await saveDoc("bookings", newBooking);

    const privateNotification = {
      id: `n-${crypto.randomUUID().slice(0, 8)}`,
      userId: req.user.id,
      title: `Booking Confirmed • ${id}`,
      message: `${newBooking.movieTitle} (${newBooking.seats.join(", ")}) on ${newBooking.date} — Paid via Stripe.`,
      time: "Just now",
      readBy: [],
      type: "booking",
      createdAt: now,
    };
    notifications.unshift(privateNotification);
    await saveDoc("notifications", privateNotification);

    sendToUser(req.user.id, "notification", {
      id: privateNotification.id,
      title: privateNotification.title,
      message: privateNotification.message,
      time: privateNotification.time,
      unread: true,
      type: privateNotification.type,
      createdAt: privateNotification.createdAt,
    });

    broadcast("seat_booked", {
      hallId,
      date,
      time,
      seats,
    });

    sendBookingETicketEmail(newBooking).catch(() => {});

    return res.status(201).json({ booking: newBooking });
  } catch (err) {
    return next(err);
  }
});

// POST /api/bookings (Box-office staff booking or test mode; customers must use Stripe Checkout when Stripe is configured)
router.post("/", authenticate, bookingLimiter, async (req, res, next) => {
  try {
    if (
      isStripeConfigured() &&
      process.env.NODE_ENV !== "test" &&
      !isStaff(req.user)
    ) {
      return res.status(403).json({
        error: "Please complete payment through Stripe Checkout",
      });
    }
  const movieId = String(req.body.movieId || "").trim();
  const hallId = String(req.body.hallId || "").trim();
  const cinemaName = normalizeCinema(req.body.cinemaName);
  const date = String(req.body.date || "").trim();
  const time = String(req.body.time || "").trim();
  const holderId = req.user.id;
  const customerName = String(req.body.customerName || req.user.name || "Customer").trim();
  const customerEmail = String(req.user.email || "").trim().toLowerCase();
  const seats = Array.isArray(req.body.seats)
    ? Array.from(
        new Set(req.body.seats.map((s) => String(s).trim().toUpperCase()).filter(Boolean))
      )
    : [];

  if (!movieId || !hallId || !date || !time || seats.length === 0) {
    return res.status(400).json({
      error: "movieId, hallId, date, time, and at least one seat are required",
    });
  }

  if (seats.length > MAX_SEATS_PER_REQUEST) {
    return res.status(400).json({
      error: `Cannot book more than ${MAX_SEATS_PER_REQUEST} seats per booking`,
    });
  }

  let movieObj = movies.find((m) => m.id === movieId);
  if (!movieObj && isDBConnected()) {
    const dbMovie = await Movie.findOne({ id: movieId });
    if (dbMovie) {
      movieObj = dbMovie.toJSON();
      movies.push(movieObj);
    }
  }
  if (!movieObj && movieId.startsWith("tmdb-") && isTmdbConfigured()) {
    const tmdbId = Number(movieId.slice(5));
    if (Number.isInteger(tmdbId) && tmdbId > 0) {
      movieObj = await fetchTmdbMovieDetails(tmdbId);
      movies.push(movieObj);
    }
  }
  if (!movieObj) {
    return res.status(404).json({ error: "Movie not found" });
  }

  const hallObj = halls.find((h) => h.id === hallId);
  if (!hallObj) {
    return res.status(404).json({ error: "Hall not found" });
  }

  purgeExpiredLocks();
  const alreadyBooked = new Set(
    getScreeningBookedSeats(hallObj.id, hallObj.name, date, time, cinemaName)
  );
  const blocked = new Set((hallObj.blockedSeats || []).map((s) => s.toUpperCase()));

  for (const seat of seats) {
    if (!isValidSeatForHall(hallObj, seat)) {
      return res.status(400).json({
        error: `Invalid seat "${seat}" for ${hallObj.name}`,
        seat,
      });
    }
    if (blocked.has(seat)) {
      return res.status(409).json({
        error: `Seat ${seat} is blocked for maintenance and cannot be booked`,
        seat,
      });
    }
    if (alreadyBooked.has(seat)) {
      return res.status(409).json({
        error: `Double-booking prevented: Seat ${seat} is already booked`,
        seat,
      });
    }
    const existingLock = seatLocks.get(makeLockKey(hallId, date, time, seat, cinemaName));
    if (existingLock && existingLock.holderId !== holderId) {
      return res.status(409).json({
        error: `Seat ${seat} is currently locked by another customer`,
        seat,
      });
    }
  }

  const subtotal = Number(computeSubtotal(hallObj, seats).toFixed(2));
  const promo = findPromo(req.body.promoCode);
  const discountAmount = promo
    ? Number(((subtotal * promo.discountPercent) / 100).toFixed(2))
    : 0;
  const total = Math.max(
    0,
    Number((subtotal + BOOKING_FEE - discountAmount).toFixed(2))
  );

  // Simulated payment authorization
  const paymentResult = simulatePayment(req.body.payment);
  if (!paymentResult.ok) {
    return res.status(402).json({ error: paymentResult.error });
  }

  // Release any locks held for these seats
  for (const seat of seats) {
    seatLocks.delete(makeLockKey(hallId, date, time, seat, cinemaName));
  }

  const id = generateBookingId();
  const now = new Date().toISOString();
  const newBooking = {
    id,
    movieId: movieObj.id,
    movieTitle: movieObj.title,
    hallId: hallObj.id,
    hallName: cinemaName ? `${cinemaName} • ${hallObj.name}` : hallObj.name,
    cinemaName: cinemaName || "CineBook Downtown IMAX",
    date,
    time,
    seats,
    subtotal,
    bookingFee: BOOKING_FEE,
    promoCode: promo ? promo.code : null,
    discountAmount,
    total,
    paymentStatus: "Paid",
    transactionId: paymentResult.transactionId,
    status: "Confirmed",
    userId: req.user.id,
    customerName,
    customerEmail,
    createdAt: now,
    updatedAt: now,
  };

  bookings.unshift(newBooking);
  await saveDoc("bookings", newBooking);

  const privateNotification = {
    id: `n-${crypto.randomUUID().slice(0, 8)}`,
    userId: req.user.id,
    title: `Booking Confirmed • ${id}`,
    message: `${newBooking.movieTitle} (${newBooking.seats.join(", ")}) on ${newBooking.date}.`,
    time: "Just now",
    readBy: [],
    type: "booking",
    createdAt: now,
  };
  notifications.unshift(privateNotification);
  await saveDoc("notifications", privateNotification);

  sendToUser(req.user.id, "notification", {
    id: privateNotification.id,
    title: privateNotification.title,
    message: privateNotification.message,
    time: privateNotification.time,
    unread: true,
    type: privateNotification.type,
    createdAt: privateNotification.createdAt,
  });

  broadcast("seat_booked", {
    hallId: hallObj.id,
    date,
    time,
    seats,
  });

  sendBookingETicketEmail(newBooking).catch(() => {});

  return res.status(201).json({ booking: newBooking });
  } catch (err) {
    return next(err);
  }
});

// PATCH /api/bookings/:id (Admin/Moderator update)
router.patch("/:id", authenticate, authorize("admin", "moderator"), async (req, res) => {
  const booking = bookings.find((b) => b.id === req.params.id);
  if (!booking) {
    return res.status(404).json({ error: "Booking not found" });
  }

  const prevStatus = booking.status;
  if (req.body.status !== undefined) {
    const nextStatus = String(req.body.status).trim();
    if (!VALID_BOOKING_STATUSES.has(nextStatus)) {
      return res.status(400).json({
        error: "Invalid booking status. Use Confirmed, Completed, or Cancelled.",
      });
    }
    booking.status = nextStatus;
  }
  if (req.body.customerName !== undefined) {
    booking.customerName = String(req.body.customerName).trim();
  }
  booking.updatedAt = new Date().toISOString();
  await saveDoc("bookings", booking);

  if (prevStatus !== "Cancelled" && booking.status === "Cancelled") {
    broadcast("seat_released", {
      hallId: booking.hallId,
      date: booking.date,
      time: booking.time,
      seats: booking.seats,
    });
  }

  return res.json({ booking });
});

// POST /api/bookings/:id/cancel (Owner or Admin/Moderator: Cancel booking, issue Stripe refund if applicable & release seats)
router.post("/:id/cancel", authenticate, async (req, res, next) => {
  try {
    const booking = bookings.find((b) => b.id === req.params.id);
    if (!booking) {
      return res.status(404).json({ error: "Booking not found" });
    }
    if (!canAccessBooking(req.user, booking)) {
      return res.status(403).json({ error: "Forbidden: you cannot cancel this booking" });
    }
    if (booking.status === "Cancelled") {
      return res.status(400).json({ error: "Booking is already cancelled" });
    }
    if (booking.status === "Completed") {
      return res.status(400).json({ error: "Completed bookings cannot be cancelled" });
    }
    if (booking.status !== "Confirmed") {
      return res.status(400).json({
        error: `Cannot cancel booking with status "${booking.status}"`,
      });
    }

    let stripeRefundId = null;
    if (booking.paymentIntentId && isStripeConfigured()) {
      const refund = await createRefund(booking.paymentIntentId);
      stripeRefundId = refund?.id || null;
    }

    booking.status = "Cancelled";
    booking.cancellationReason = String(req.body.reason || "Customer request").trim();
    booking.refundStatus = stripeRefundId ? "Refunded via Stripe" : "Refunded";
    if (stripeRefundId) booking.stripeRefundId = stripeRefundId;
    booking.cancelledAt = new Date().toISOString();
    booking.updatedAt = booking.cancelledAt;
    await saveDoc("bookings", booking);

    broadcast("seat_released", {
      hallId: booking.hallId,
      date: booking.date,
      time: booking.time,
      seats: booking.seats,
    });

    return res.json({
      booking,
      message: `Booking ${booking.id} cancelled and LKR ${Number(booking.total).toFixed(2)} refunded${stripeRefundId ? " via Stripe" : ""}.`,
    });
  } catch (err) {
    return next(err);
  }
});

// DELETE /api/bookings/:id (Admin / Moderator)
router.delete("/:id", authenticate, authorize("admin", "moderator"), async (req, res) => {
  const index = bookings.findIndex((b) => b.id === req.params.id);
  if (index === -1) {
    return res.status(404).json({ error: "Booking not found" });
  }
  const [removed] = bookings.splice(index, 1);
  await deleteDoc("bookings", removed.id);
  return res.status(204).send();
});

module.exports = router;
