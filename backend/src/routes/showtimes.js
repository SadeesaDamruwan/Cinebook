const crypto = require("crypto");
const express = require("express");
const { halls, movies, showtimes } = require("../store");
const { authenticate, authorize } = require("../middleware/auth");
const { saveDoc, deleteDoc } = require("../services/persistence");

const router = express.Router();

const DEFAULT_SLOT_GAP_MINUTES = 120;

function parseTimeToMinutes(timeStr) {
  const match = String(timeStr || "")
    .trim()
    .match(/^(\d{1,2}):(\d{2})\s*(AM|PM)?$/i);
  if (!match) return null;

  let hours = Number(match[1]);
  const minutes = Number(match[2]);
  const meridiem = (match[3] || "").toUpperCase();

  if (Number.isNaN(hours) || Number.isNaN(minutes) || minutes < 0 || minutes > 59) {
    return null;
  }

  if (meridiem === "PM" && hours < 12) hours += 12;
  if (meridiem === "AM" && hours === 12) hours = 0;
  if (hours < 0 || hours > 23) return null;

  return hours * 60 + minutes;
}

function findShowtimeClash({ hallId, dateId, times, excludeId = null }) {
  const candidateMinutes = times
    .map((t) => ({ raw: t, mins: parseTimeToMinutes(t) }))
    .filter((item) => item.mins !== null);

  // Check intra-request overlaps between candidate times in the same slot
  for (let i = 0; i < candidateMinutes.length; i += 1) {
    for (let j = i + 1; j < candidateMinutes.length; j += 1) {
      if (
        Math.abs(candidateMinutes[i].mins - candidateMinutes[j].mins) <
        DEFAULT_SLOT_GAP_MINUTES
      ) {
        return {
          showtimeId: null,
          existingTime: candidateMinutes[i].raw,
          candidateTime: candidateMinutes[j].raw,
          movieTitle: "another time in this request",
        };
      }
    }
  }

  for (const existing of showtimes) {
    if (existing.id === excludeId) continue;
    if (existing.hallId !== hallId || existing.dateId !== dateId) continue;

    for (const existingTime of existing.times) {
      const exMins = parseTimeToMinutes(existingTime);
      if (exMins === null) continue;

      for (const candidate of candidateMinutes) {
        if (Math.abs(candidate.mins - exMins) < DEFAULT_SLOT_GAP_MINUTES) {
          const conflictingMovie = movies.find((m) => m.id === existing.movieId);
          return {
            showtimeId: existing.id,
            existingTime,
            candidateTime: candidate.raw,
            movieTitle: conflictingMovie ? conflictingMovie.title : existing.movieId,
          };
        }
      }
    }
  }
  return null;
}

// GET /api/showtimes (filterable by movieId, hallId, dateId)
router.get("/", (req, res) => {
  const { movieId, hallId, dateId } = req.query;
  let result = showtimes.slice();

  if (movieId) result = result.filter((st) => st.movieId === String(movieId));
  if (hallId) result = result.filter((st) => st.hallId === String(hallId));
  if (dateId) result = result.filter((st) => st.dateId === String(dateId));

  return res.json({ showtimes: result });
});

// GET /api/showtimes/:id
router.get("/:id", (req, res) => {
  const slot = showtimes.find((st) => st.id === req.params.id);
  if (!slot) {
    return res.status(404).json({ error: "Showtime not found" });
  }
  return res.json({ showtime: slot });
});

// POST /api/showtimes (Admin / Moderator, with clash checking)
router.post("/", authenticate, authorize("admin", "moderator"), (req, res) => {
  const movieId = String(req.body.movieId || "").trim();
  const hallId = String(req.body.hallId || "").trim();
  const dateId = String(req.body.dateId || "d1").trim();
  const rawTimes = Array.isArray(req.body.times)
    ? req.body.times
    : req.body.time
    ? [req.body.time]
    : [];
  const times = rawTimes.map((t) => String(t).trim()).filter(Boolean);

  if (!movieId || !hallId || times.length === 0) {
    return res.status(400).json({
      error: "movieId, hallId, and at least one showtime are required",
    });
  }

  if (!movies.some((m) => m.id === movieId)) {
    return res.status(404).json({ error: "Movie not found" });
  }

  if (!halls.some((h) => h.id === hallId)) {
    return res.status(404).json({ error: "Hall not found" });
  }

  const invalidTime = times.find((t) => parseTimeToMinutes(t) === null);
  if (invalidTime) {
    return res.status(400).json({
      error: `Invalid time format "${invalidTime}". Use e.g. "09:30 PM" or "21:30".`,
    });
  }

  const clash = findShowtimeClash({ hallId, dateId, times });
  if (clash) {
    return res.status(409).json({
      error: `Showtime clash in hall: "${clash.candidateTime}" overlaps with ${clash.movieTitle} at ${clash.existingTime} (requires ${DEFAULT_SLOT_GAP_MINUTES} min gap).`,
      clash,
    });
  }

  const newSlot = {
    id: `st-${crypto.randomUUID().slice(0, 8)}`,
    movieId,
    hallId,
    dateId,
    times,
  };

  showtimes.push(newSlot);
  saveDoc("showtimes", newSlot);
  return res.status(201).json({ showtime: newSlot });
});

// PATCH /api/showtimes/:id (Admin / Moderator, with clash checking)
router.patch("/:id", authenticate, authorize("admin", "moderator"), (req, res) => {
  const slot = showtimes.find((st) => st.id === req.params.id);
  if (!slot) {
    return res.status(404).json({ error: "Showtime not found" });
  }

  const nextMovieId = req.body.movieId !== undefined ? String(req.body.movieId).trim() : slot.movieId;
  const nextHallId = req.body.hallId !== undefined ? String(req.body.hallId).trim() : slot.hallId;
  const nextDateId = req.body.dateId !== undefined ? String(req.body.dateId).trim() : slot.dateId;
  const nextTimes =
    req.body.times !== undefined && Array.isArray(req.body.times)
      ? req.body.times.map((t) => String(t).trim()).filter(Boolean)
      : slot.times;

  if (!movies.some((m) => m.id === nextMovieId)) {
    return res.status(404).json({ error: "Movie not found" });
  }
  if (!halls.some((h) => h.id === nextHallId)) {
    return res.status(404).json({ error: "Hall not found" });
  }
  if (nextTimes.length === 0) {
    return res.status(400).json({ error: "At least one time slot is required" });
  }

  const invalidTime = nextTimes.find((t) => parseTimeToMinutes(t) === null);
  if (invalidTime) {
    return res.status(400).json({
      error: `Invalid time format "${invalidTime}". Use e.g. "09:30 PM" or "21:30".`,
    });
  }

  const clash = findShowtimeClash({
    hallId: nextHallId,
    dateId: nextDateId,
    times: nextTimes,
    excludeId: slot.id,
  });
  if (clash) {
    return res.status(409).json({
      error: `Showtime clash in hall: "${clash.candidateTime}" overlaps with ${clash.movieTitle} at ${clash.existingTime}.`,
      clash,
    });
  }

  slot.movieId = nextMovieId;
  slot.hallId = nextHallId;
  slot.dateId = nextDateId;
  slot.times = nextTimes;
  saveDoc("showtimes", slot);

  return res.json({ showtime: slot });
});

// DELETE /api/showtimes/:id (Admin / Moderator)
router.delete("/:id", authenticate, authorize("admin", "moderator"), (req, res) => {
  const index = showtimes.findIndex((st) => st.id === req.params.id);
  if (index === -1) {
    return res.status(404).json({ error: "Showtime not found" });
  }

  const [removed] = showtimes.splice(index, 1);
  deleteDoc("showtimes", removed.id);
  return res.status(204).send();
});

module.exports = router;
