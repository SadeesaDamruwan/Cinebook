const express = require("express");
const rateLimit = require("express-rate-limit");
const { sendContactInquiryEmail } = require("../services/email");

const router = express.Router();
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const VALID_TOPICS = new Set([
  "Booking Support",
  "Private Hall Rental",
  "Lost & Found",
  "Feedback",
]);

const contactLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 15,
  standardHeaders: true,
  legacyHeaders: false,
  skip: () => process.env.NODE_ENV === "test",
});

// POST /api/contact — Sends inquiry email to the CineBook owner (sadisazoome@gmail.com)
router.post("/", contactLimiter, async (req, res, next) => {
  try {
    const name = String(req.body.name || "").trim();
    const email = String(req.body.email || "").trim().toLowerCase();
    const rawSubject = String(req.body.subject || "Booking Support").trim();
    const subject = VALID_TOPICS.has(rawSubject) ? rawSubject : "Booking Support";
    const phone = String(req.body.phone || "").trim();
    const bookingRef = String(req.body.bookingRef || "").trim();
    const message = String(req.body.message || "").trim();

    if (!name || !EMAIL_REGEX.test(email) || message.length < 5) {
      return res.status(400).json({
        error: "Please provide your name, a valid email address, and a message (at least 5 characters).",
      });
    }

    const delivery = await sendContactInquiryEmail({
      name,
      email,
      subject,
      phone,
      bookingRef,
      message,
    });

    return res.status(201).json({
      ok: true,
      delivered: Boolean(delivery?.sent),
      message: "Your inquiry has been sent to our CineBook Concierge team.",
    });
  } catch (err) {
    return next(err);
  }
});

module.exports = router;
