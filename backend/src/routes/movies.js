const crypto = require("crypto");
const express = require("express");
const rateLimit = require("express-rate-limit");
const { movies, reviews, watchlists, halls, showtimes } = require("../store");
const { authenticate, authorize } = require("../middleware/auth");
const { isDBConnected } = require("../db");
const Movie = require("../models/Movie");
const {
  isTmdbConfigured,
  fetchTmdbCatalog,
  searchTmdbMovies,
  fetchTmdbMovieDetails,
} = require("../services/tmdb");

const router = express.Router();
const VALID_STATUSES = new Set(["now_showing", "upcoming"]);

const tmdbLimiter = rateLimit({
  windowMs: 5 * 60 * 1000,
  max: 30,
  standardHeaders: true,
  legacyHeaders: false,
  skip: () => process.env.NODE_ENV === "test",
});

function ensureDefaultShowtimesForMovie(movieId) {
  const existing = showtimes.filter((st) => st.movieId === movieId);
  if (existing.length > 0) return existing;

  const defaults = [
    { hallId: halls[0]?.id || "h1", times: ["11:00 AM", "03:00 PM", "07:00 PM", "10:15 PM"] },
    { hallId: halls[1]?.id || "h2", times: ["12:30 PM", "04:30 PM", "08:30 PM"] },
    { hallId: halls[2]?.id || "h3", times: ["01:30 PM", "05:45 PM", "09:30 PM"] },
  ];

  const created = [];
  for (const def of defaults) {
    const slot = {
      id: `st-${crypto.randomUUID().slice(0, 8)}`,
      movieId,
      hallId: def.hallId,
      dateId: "d1",
      times: def.times,
    };
    showtimes.push(slot);
    created.push(slot);
  }
  return created;
}

function upsertMemoryMovie(movieObj) {
  const idx = movies.findIndex((m) => m.id === movieObj.id);
  if (idx !== -1) {
    movies[idx] = { ...movies[idx], ...movieObj };
    return movies[idx];
  }
  movies.push(movieObj);
  return movieObj;
}

function normalizeCast(cast) {
  if (Array.isArray(cast)) {
    return cast.map((item) => String(item).trim()).filter(Boolean);
  }
  if (typeof cast === "string") {
    return cast
      .split(",")
      .map((item) => item.trim())
      .filter(Boolean);
  }
  return ["Lead Ensemble"];
}

function getReviewStatsForMovie(movieId) {
  const approvedReviews = reviews.filter(
    (r) => r.movieId === movieId && r.status === "Approved"
  );
  const averageRating =
    approvedReviews.length > 0
      ? Number(
          (
            approvedReviews.reduce((sum, r) => sum + Number(r.rating), 0) /
            approvedReviews.length
          ).toFixed(1)
        )
      : null;
  return { count: approvedReviews.length, averageRating };
}

function escapeRegex(value) {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function buildMongoSort(sort) {
  switch (sort) {
    case "price":
    case "price_asc":
      return { price: 1 };
    case "price_desc":
      return { price: -1 };
    case "title":
      return { title: 1 };
    case "releaseDate":
      return { releaseDate: 1 };
    case "rating":
    default:
      return { rating: -1 };
  }
}

// GET /api/movies (Search + Filters + Sort — backed by MongoDB when connected)
router.get("/", async (req, res, next) => {
  try {
    const { q, genre, status, language, minRating, sort } = req.query;

    if (isDBConnected()) {
      const filter = {};

      if (status && VALID_STATUSES.has(String(status))) {
        filter.status = String(status);
      }

      if (genre && String(genre).toLowerCase() !== "all") {
        const gRegex = new RegExp(`^${escapeRegex(String(genre).trim())}$`, "i");
        filter.$or = [{ genre: gRegex }, { subGenres: gRegex }];
      }

      if (language) {
        filter.language = new RegExp(escapeRegex(String(language).trim()), "i");
      }

      if (minRating !== undefined && minRating !== "") {
        const min = Number(minRating);
        if (!Number.isNaN(min)) {
          filter.rating = { $gte: min };
        }
      }

      if (q && String(q).trim()) {
        const qRegex = new RegExp(escapeRegex(String(q).trim()), "i");
        const searchClause = {
          $or: [
            { title: qRegex },
            { genre: qRegex },
            { director: qRegex },
            { synopsis: qRegex },
            { tagline: qRegex },
            { cast: qRegex },
          ],
        };
        if (filter.$or) {
          filter.$and = [{ $or: filter.$or }, searchClause];
          delete filter.$or;
        } else {
          filter.$or = searchClause.$or;
        }
      }

      const docs = await Movie.find(filter).sort(buildMongoSort(sort));
      const result = docs.map((doc) => doc.toJSON());
      return res.json({ movies: result, total: result.length, source: "mongodb" });
    }

    // Fallback: in-memory store
    let result = movies.slice();

    if (status && VALID_STATUSES.has(String(status))) {
      result = result.filter((m) => m.status === status);
    }

    if (genre && String(genre).toLowerCase() !== "all") {
      const g = String(genre).trim().toLowerCase();
      result = result.filter(
        (m) =>
          m.genre.toLowerCase() === g ||
          (Array.isArray(m.subGenres) &&
            m.subGenres.some((sg) => sg.toLowerCase() === g))
      );
    }

    if (language) {
      const lang = String(language).trim().toLowerCase();
      result = result.filter((m) => m.language.toLowerCase().includes(lang));
    }

    if (minRating !== undefined && minRating !== "") {
      const min = Number(minRating);
      if (!Number.isNaN(min)) {
        result = result.filter((m) => Number(m.rating) >= min);
      }
    }

    if (q && String(q).trim()) {
      const term = String(q).trim().toLowerCase();
      result = result.filter(
        (m) =>
          m.title.toLowerCase().includes(term) ||
          m.genre.toLowerCase().includes(term) ||
          (m.director || "").toLowerCase().includes(term) ||
          (m.synopsis || "").toLowerCase().includes(term) ||
          (m.tagline || "").toLowerCase().includes(term) ||
          (Array.isArray(m.cast) &&
            m.cast.some((actor) => actor.toLowerCase().includes(term)))
      );
    }

    switch (sort) {
      case "price":
      case "price_asc":
        result.sort((a, b) => a.price - b.price);
        break;
      case "price_desc":
        result.sort((a, b) => b.price - a.price);
        break;
      case "title":
        result.sort((a, b) => a.title.localeCompare(b.title));
        break;
      case "releaseDate":
        result.sort((a, b) => String(a.releaseDate).localeCompare(String(b.releaseDate)));
        break;
      case "rating":
      default:
        result.sort((a, b) => b.rating - a.rating);
        break;
    }

    return res.json({ movies: result, total: result.length, source: "memory" });
  } catch (err) {
    return next(err);
  }
});

// GET /api/movies/tmdb/catalog (Live TMDB Now Playing & Upcoming)
router.get("/tmdb/catalog", async (req, res, next) => {
  try {
    if (!isTmdbConfigured()) {
      return res.status(503).json({ error: "TMDB integration is not configured" });
    }
    const list = await fetchTmdbCatalog();
    for (const item of list) {
      upsertMemoryMovie(item);
      ensureDefaultShowtimesForMovie(item.id);
    }
    return res.json({ movies: list, total: list.length, source: "tmdb" });
  } catch (err) {
    return next(err);
  }
});

// GET /api/movies/tmdb/search?q=... (Live TMDB Search)
router.get("/tmdb/search", tmdbLimiter, async (req, res, next) => {
  try {
    if (!isTmdbConfigured()) {
      return res.status(503).json({ error: "TMDB integration is not configured" });
    }
    const q = String(req.query.q || "").trim();
    if (!q) {
      return res.json({ movies: [], total: 0, source: "tmdb" });
    }
    const list = await searchTmdbMovies(q, Number(req.query.page) || 1);
    return res.json({ movies: list, total: list.length, source: "tmdb" });
  } catch (err) {
    return next(err);
  }
});

// POST /api/movies/tmdb/import/:tmdbId (Fetch full TMDB details, save to catalog & schedule showtimes)
router.post("/tmdb/import/:tmdbId", tmdbLimiter, async (req, res, next) => {
  try {
    if (!isTmdbConfigured()) {
      return res.status(503).json({ error: "TMDB integration is not configured" });
    }
    const tmdbId = Number(req.params.tmdbId);
    if (!Number.isInteger(tmdbId) || tmdbId <= 0) {
      return res.status(400).json({ error: "Invalid TMDB movie ID" });
    }

    const detailed = await fetchTmdbMovieDetails(tmdbId);
    let savedMovie = detailed;

    if (isDBConnected()) {
      const doc = await Movie.findOneAndUpdate(
        { id: detailed.id },
        { $set: detailed },
        { upsert: true, new: true, setDefaultsOnInsert: true }
      );
      savedMovie = doc.toJSON();
    }

    upsertMemoryMovie(savedMovie);
    const movieShowtimes = ensureDefaultShowtimesForMovie(savedMovie.id);

    return res.json({ movie: savedMovie, showtimes: movieShowtimes });
  } catch (err) {
    return next(err);
  }
});

// GET /api/movies/:id
router.get("/:id", async (req, res, next) => {
  try {
    let movie = null;
    if (isDBConnected()) {
      const doc = await Movie.findOne({ id: req.params.id });
      movie = doc ? doc.toJSON() : null;
    } else {
      movie = movies.find((m) => m.id === req.params.id) || null;
    }

    if (!movie) {
      return res.status(404).json({ error: "Movie not found" });
    }

    return res.json({
      movie,
      reviewStats: getReviewStatsForMovie(movie.id),
    });
  } catch (err) {
    return next(err);
  }
});

// POST /api/movies (Admin / Moderator)
router.post("/", authenticate, authorize("admin", "moderator"), async (req, res, next) => {
  try {
    const title = String(req.body.title || "").trim();
    const genre = String(req.body.genre || "").trim();
    const duration = String(req.body.duration || "").trim();
    const price = Number(req.body.price);

    if (!title || !genre || !duration || Number.isNaN(price) || price <= 0) {
      return res.status(400).json({
        error: "Title, genre, duration, and a positive ticket price are required",
      });
    }

    const status = VALID_STATUSES.has(req.body.status)
      ? req.body.status
      : "now_showing";

    const now = new Date().toISOString();
    const movieData = {
      id: `m-${crypto.randomUUID().slice(0, 8)}`,
      title,
      tagline:
        String(req.body.tagline || "").trim() ||
        "Now playing in luxury laser auditoriums.",
      genre,
      subGenres:
        Array.isArray(req.body.subGenres) && req.body.subGenres.length > 0
          ? req.body.subGenres.map((s) => String(s).trim()).filter(Boolean)
          : [genre],
      rating:
        req.body.rating !== undefined && !Number.isNaN(Number(req.body.rating))
          ? Math.min(10, Math.max(0, Number(req.body.rating)))
          : 8.5,
      duration,
      language: String(req.body.language || "English").trim(),
      releaseDate: String(req.body.releaseDate || "").trim() || now.slice(0, 10),
      status,
      isPremiere: Boolean(req.body.isPremiere),
      price,
      posterGradient:
        String(req.body.posterGradient || "").trim() ||
        "from-red-800 via-slate-900 to-black",
      accentColor: String(req.body.accentColor || "#e50914").trim(),
      director: String(req.body.director || "TBA").trim(),
      cast: normalizeCast(req.body.cast),
      synopsis:
        String(req.body.synopsis || "").trim() ||
        "A high-stakes theatrical spectacle engineered for IMAX Laser.",
    };

    if (isDBConnected()) {
      const created = await Movie.create(movieData);
      const json = created.toJSON();
      movies.unshift(json);
      return res.status(201).json({ movie: json });
    }

    const fallbackMovie = { ...movieData, createdAt: now, updatedAt: now };
    movies.unshift(fallbackMovie);
    return res.status(201).json({ movie: fallbackMovie });
  } catch (err) {
    return next(err);
  }
});

// PATCH /api/movies/:id (Admin / Moderator)
router.patch("/:id", authenticate, authorize("admin", "moderator"), async (req, res, next) => {
  try {
    const updates = {};

    if (req.body.title !== undefined) {
      const title = String(req.body.title).trim();
      if (!title) return res.status(400).json({ error: "Title cannot be empty" });
      updates.title = title;
    }

    if (req.body.tagline !== undefined) {
      updates.tagline = String(req.body.tagline).trim();
    }

    if (req.body.genre !== undefined) {
      const genre = String(req.body.genre).trim();
      if (!genre) return res.status(400).json({ error: "Genre cannot be empty" });
      updates.genre = genre;
    }

    if (req.body.subGenres !== undefined && Array.isArray(req.body.subGenres)) {
      updates.subGenres = req.body.subGenres.map((s) => String(s).trim()).filter(Boolean);
    }

    if (req.body.duration !== undefined) {
      const duration = String(req.body.duration).trim();
      if (!duration) return res.status(400).json({ error: "Duration cannot be empty" });
      updates.duration = duration;
    }

    if (req.body.language !== undefined) {
      updates.language = String(req.body.language).trim();
    }

    if (req.body.releaseDate !== undefined) {
      updates.releaseDate = String(req.body.releaseDate).trim();
    }

    if (req.body.director !== undefined) {
      updates.director = String(req.body.director).trim();
    }

    if (req.body.synopsis !== undefined) {
      updates.synopsis = String(req.body.synopsis).trim();
    }

    if (req.body.status !== undefined) {
      if (!VALID_STATUSES.has(req.body.status)) {
        return res.status(400).json({ error: "Invalid movie status" });
      }
      updates.status = req.body.status;
    }

    if (req.body.price !== undefined) {
      const price = Number(req.body.price);
      if (Number.isNaN(price) || price <= 0) {
        return res.status(400).json({ error: "Price must be a positive number" });
      }
      updates.price = price;
    }

    if (req.body.rating !== undefined) {
      const rating = Number(req.body.rating);
      if (Number.isNaN(rating) || rating < 0 || rating > 10) {
        return res.status(400).json({ error: "Rating must be between 0 and 10" });
      }
      updates.rating = rating;
    }

    if (req.body.cast !== undefined) {
      updates.cast = normalizeCast(req.body.cast);
    }

    if (req.body.isPremiere !== undefined) {
      updates.isPremiere = Boolean(req.body.isPremiere);
    }

    if (isDBConnected()) {
      const doc = await Movie.findOneAndUpdate(
        { id: req.params.id },
        { $set: updates },
        { new: true, runValidators: true }
      );
      if (!doc) {
        return res.status(404).json({ error: "Movie not found" });
      }
      const json = doc.toJSON();
      const idx = movies.findIndex((m) => m.id === req.params.id);
      if (idx !== -1) movies[idx] = json;
      return res.json({ movie: json });
    }

    const movie = movies.find((m) => m.id === req.params.id);
    if (!movie) {
      return res.status(404).json({ error: "Movie not found" });
    }
    Object.assign(movie, updates, { updatedAt: new Date().toISOString() });
    return res.json({ movie });
  } catch (err) {
    return next(err);
  }
});

// DELETE /api/movies/:id (Admin / Moderator)
router.delete("/:id", authenticate, authorize("admin", "moderator"), async (req, res, next) => {
  try {
    const targetId = req.params.id;
    let deleted = false;

    if (isDBConnected()) {
      const doc = await Movie.findOneAndDelete({ id: targetId });
      if (!doc) {
        return res.status(404).json({ error: "Movie not found" });
      }
      deleted = true;
    }

    const index = movies.findIndex((m) => m.id === targetId);
    if (index !== -1) {
      movies.splice(index, 1);
      deleted = true;
    }

    if (!deleted) {
      return res.status(404).json({ error: "Movie not found" });
    }

    for (let i = reviews.length - 1; i >= 0; i -= 1) {
      if (reviews[i].movieId === targetId) {
        reviews.splice(i, 1);
      }
    }

    for (const list of watchlists.values()) {
      list.delete(targetId);
    }

    return res.status(204).send();
  } catch (err) {
    return next(err);
  }
});

module.exports = router;
