const express = require("express");
const { movies, watchlists } = require("../store");
const { authenticate } = require("../middleware/auth");
const { isDBConnected } = require("../db");
const Movie = require("../models/Movie");
const { saveWatchlist } = require("../services/persistence");

const router = express.Router();

router.use(authenticate);

async function resolveMovie(movieId) {
  let movie = movies.find((m) => m.id === movieId);
  if (!movie && isDBConnected()) {
    const dbMovie = await Movie.findOne({ id: movieId });
    if (dbMovie) {
      movie = dbMovie.toJSON();
      movies.push(movie);
    }
  }
  return movie || null;
}

function getUserSet(userId) {
  if (!watchlists.has(userId)) {
    watchlists.set(userId, new Set());
  }
  return watchlists.get(userId);
}

function serializeWatchlist(userSet) {
  const movieIds = Array.from(userSet);
  const items = movies.filter((m) => userSet.has(m.id));
  return { movieIds, movies: items };
}

// GET /api/watchlist
router.get("/", (req, res) => {
  const userSet = getUserSet(req.user.id);
  return res.json(serializeWatchlist(userSet));
});

// POST /api/watchlist/:movieId
router.post("/:movieId", async (req, res, next) => {
  try {
    const movie = await resolveMovie(req.params.movieId);
    if (!movie) {
      return res.status(404).json({ error: "Movie not found" });
    }

    const userSet = getUserSet(req.user.id);
    userSet.add(movie.id);
    await saveWatchlist(req.user.id, userSet);
    return res.status(201).json({
      ...serializeWatchlist(userSet),
      watchlisted: true,
    });
  } catch (err) {
    return next(err);
  }
});

// POST /api/watchlist/:movieId/toggle
router.post("/:movieId/toggle", async (req, res, next) => {
  try {
    const movie = await resolveMovie(req.params.movieId);
    if (!movie) {
      return res.status(404).json({ error: "Movie not found" });
    }

    const userSet = getUserSet(req.user.id);
    let watchlisted;
    if (userSet.has(movie.id)) {
      userSet.delete(movie.id);
      watchlisted = false;
    } else {
      userSet.add(movie.id);
      watchlisted = true;
    }

    await saveWatchlist(req.user.id, userSet);
    return res.json({
      ...serializeWatchlist(userSet),
      watchlisted,
    });
  } catch (err) {
    return next(err);
  }
});

// DELETE /api/watchlist/:movieId
router.delete("/:movieId", async (req, res) => {
  const userSet = getUserSet(req.user.id);
  userSet.delete(req.params.movieId);
  await saveWatchlist(req.user.id, userSet);
  return res.json({
    ...serializeWatchlist(userSet),
    watchlisted: false,
  });
});

module.exports = router;
