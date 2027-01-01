const crypto = require("crypto");
const express = require("express");
const { movies, reviews } = require("../store");
const { authenticate, authorize } = require("../middleware/auth");
const { isDBConnected } = require("../db");
const Movie = require("../models/Movie");
const { saveDoc, deleteDoc } = require("../services/persistence");

const router = express.Router();
const VALID_MODERATION_STATUSES = new Set([
  "Approved",
  "Pending",
  "Flagged",
  "Hidden",
]);

// GET /api/reviews (Public approved reviews, filterable by movieId or rating)
router.get("/", (req, res) => {
  const { movieId, rating } = req.query;
  let result = reviews.filter((r) => r.status === "Approved");

  if (movieId) {
    result = result.filter((r) => r.movieId === String(movieId));
  }

  if (rating !== undefined && rating !== "") {
    const target = Number(rating);
    if (!Number.isNaN(target)) {
      result = result.filter((r) => Number(r.rating) === target);
    }
  }

  return res.json({ reviews: result });
});

// GET /api/reviews/mine (Authenticated user's own reviews)
router.get("/mine", authenticate, (req, res) => {
  const mine = reviews.filter((r) => r.userId === req.user.id);
  return res.json({ reviews: mine });
});

// GET /api/reviews/moderation (Admin / Moderator: all reviews with optional status filter)
router.get(
  "/moderation",
  authenticate,
  authorize("admin", "moderator"),
  (req, res) => {
    const { status, movieId } = req.query;
    let result = reviews.slice();

    if (status && String(status) !== "All") {
      result = result.filter((r) => r.status === String(status));
    }

    if (movieId) {
      result = result.filter((r) => r.movieId === String(movieId));
    }

    return res.json({ reviews: result });
  }
);

// POST /api/reviews (Create review)
router.post("/", authenticate, async (req, res, next) => {
  try {
    const movieId = String(req.body.movieId || "").trim();
    const comment = String(req.body.comment || "").trim();
    const rating = Number(req.body.rating);

    if (!movieId || !comment) {
      return res.status(400).json({ error: "movieId and comment are required" });
    }

    if (Number.isNaN(rating) || rating < 1 || rating > 5) {
      return res.status(400).json({ error: "Rating must be between 1 and 5" });
    }

    let movie = movies.find((m) => m.id === movieId);
    if (!movie && isDBConnected()) {
      const dbMovie = await Movie.findOne({ id: movieId });
      if (dbMovie) {
        movie = dbMovie.toJSON();
        movies.push(movie);
      }
    }
    if (!movie) {
      return res.status(404).json({ error: "Movie not found" });
    }

    const now = new Date().toISOString();
    const review = {
      id: `r-${crypto.randomUUID().slice(0, 8)}`,
      movieId: movie.id,
      movieTitle: movie.title,
      userId: req.user.id,
      userName: req.user.name,
      rating: Math.round(rating),
      comment,
      date: now.slice(0, 10),
      status: "Approved",
      moderatorNote: "",
      createdAt: now,
      updatedAt: now,
    };

    reviews.unshift(review);
    await saveDoc("reviews", review);
    return res.status(201).json({ review });
  } catch (err) {
    return next(err);
  }
});

// PATCH /api/reviews/:id (Owner edit rating/comment)
router.patch("/:id", authenticate, (req, res) => {
  const review = reviews.find((r) => r.id === req.params.id);
  if (!review) {
    return res.status(404).json({ error: "Review not found" });
  }

  const isStaff = req.user.role === "admin" || req.user.role === "moderator";
  if (review.userId !== req.user.id && !isStaff) {
    return res.status(403).json({ error: "Forbidden: you can only edit your own reviews" });
  }

  if (req.body.rating !== undefined) {
    const rating = Number(req.body.rating);
    if (Number.isNaN(rating) || rating < 1 || rating > 5) {
      return res.status(400).json({ error: "Rating must be between 1 and 5" });
    }
    review.rating = Math.round(rating);
  }

  if (req.body.comment !== undefined) {
    const comment = String(req.body.comment).trim();
    if (!comment) {
      return res.status(400).json({ error: "Comment cannot be empty" });
    }
    review.comment = comment;
  }

  review.updatedAt = new Date().toISOString();
  saveDoc("reviews", review);
  return res.json({ review });
});

// PATCH /api/reviews/:id/moderate (Admin / Moderator)
router.patch(
  "/:id/moderate",
  authenticate,
  authorize("admin", "moderator"),
  (req, res) => {
    const review = reviews.find((r) => r.id === req.params.id);
    if (!review) {
      return res.status(404).json({ error: "Review not found" });
    }

    const nextStatus = String(req.body.status || "").trim();
    if (!VALID_MODERATION_STATUSES.has(nextStatus)) {
      return res.status(400).json({
        error: "Invalid moderation status. Use Approved, Pending, Flagged, or Hidden.",
      });
    }

    review.status = nextStatus;
    if (req.body.moderatorNote !== undefined) {
      review.moderatorNote = String(req.body.moderatorNote).trim();
    }
    review.moderatedBy = req.user.id;
    review.updatedAt = new Date().toISOString();
    saveDoc("reviews", review);

    return res.json({ review });
  }
);

// DELETE /api/reviews/:id (Owner or Admin / Moderator)
router.delete("/:id", authenticate, (req, res) => {
  const index = reviews.findIndex((r) => r.id === req.params.id);
  if (index === -1) {
    return res.status(404).json({ error: "Review not found" });
  }

  const isStaff = req.user.role === "admin" || req.user.role === "moderator";
  if (reviews[index].userId !== req.user.id && !isStaff) {
    return res.status(403).json({ error: "Forbidden: you can only delete your own reviews" });
  }

  const [removed] = reviews.splice(index, 1);
  deleteDoc("reviews", removed.id);
  return res.status(204).send();
});

module.exports = router;
