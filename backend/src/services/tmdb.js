const TMDB_BASE = "https://api.themoviedb.org/3";
const TMDB_IMG_POSTER = "https://image.tmdb.org/t/p/w500";
const TMDB_IMG_BACKDROP = "https://image.tmdb.org/t/p/w1280";

const CACHE_TTL_MS = 10 * 60 * 1000; // 10 minutes
const cache = new Map();

const GENRE_MAP = {
  28: "Action",
  12: "Adventure",
  16: "Animation",
  35: "Comedy",
  80: "Crime",
  99: "Documentary",
  18: "Drama",
  10751: "Family",
  14: "Fantasy",
  36: "History",
  27: "Horror",
  10402: "Music",
  9648: "Mystery",
  10749: "Romance",
  878: "Sci-Fi",
  10770: "TV Movie",
  53: "Thriller",
  10752: "War",
  37: "Western",
};

const GRADIENT_POOL = [
  "from-amber-700 via-orange-900 to-stone-950",
  "from-fuchsia-800 via-purple-950 to-slate-950",
  "from-indigo-800 via-blue-950 to-slate-950",
  "from-emerald-800 via-teal-950 to-slate-950",
  "from-rose-800 via-red-950 to-zinc-950",
  "from-cyan-800 via-sky-950 to-slate-950",
];

function isTmdbConfigured() {
  return Boolean(
    (process.env.TMDB_READ_ACCESS_TOKEN || "").trim() ||
      (process.env.TMDB_API_KEY || "").trim()
  );
}

function getCached(key) {
  const entry = cache.get(key);
  if (!entry) return null;
  if (entry.expiresAt <= Date.now()) {
    cache.delete(key);
    return null;
  }
  return entry.data;
}

function setCached(key, data) {
  cache.set(key, { data, expiresAt: Date.now() + CACHE_TTL_MS });
}

async function tmdbFetch(endpoint, params = {}) {
  if (!isTmdbConfigured()) {
    throw new Error("TMDB API credentials are not configured");
  }

  const url = new URL(`${TMDB_BASE}${endpoint}`);
  Object.entries(params).forEach(([k, v]) => {
    if (v !== undefined && v !== null && String(v).trim() !== "") {
      url.searchParams.set(k, String(v));
    }
  });

  const token = (process.env.TMDB_READ_ACCESS_TOKEN || "").trim();
  const apiKey = (process.env.TMDB_API_KEY || "").trim();
  const headers = { Accept: "application/json" };

  if (token) {
    headers.Authorization = `Bearer ${token}`;
  } else if (apiKey) {
    url.searchParams.set("api_key", apiKey);
  }

  const cacheKey = url.toString();
  const cached = getCached(cacheKey);
  if (cached) return cached;

  const res = await fetch(url.toString(), { headers });
  if (!res.ok) {
    const errText = await res.text().catch(() => "");
    throw new Error(`TMDB request failed (${res.status}): ${errText.slice(0, 120)}`);
  }

  const data = await res.json();
  setCached(cacheKey, data);
  return data;
}

function formatRuntime(minutes) {
  const mins = Number(minutes);
  if (!mins || Number.isNaN(mins) || mins <= 0) return "2h 05m";
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return h > 0 ? `${h}h ${String(m).padStart(2, "0")}m` : `${m}m`;
}

function mapLanguage(code) {
  const map = {
    en: "English",
    ja: "Japanese",
    ko: "Korean",
    fr: "French",
    es: "Spanish",
    hi: "Hindi",
    de: "German",
    zh: "Mandarin",
    it: "Italian",
  };
  return map[String(code || "en").toLowerCase()] || String(code || "English").toUpperCase();
}

function normalizeTmdbMovie(raw, status = "now_showing", idx = 0) {
  const tmdbId = Number(raw.id);
  let subGenres = [];

  if (Array.isArray(raw.genres) && raw.genres.length > 0) {
    subGenres = raw.genres.map((g) => g.name).filter(Boolean);
  } else if (Array.isArray(raw.genre_ids) && raw.genre_ids.length > 0) {
    subGenres = raw.genre_ids.map((id) => GENRE_MAP[id]).filter(Boolean);
  }

  const primaryGenre = subGenres[0] || "Action";
  const rating = raw.vote_average ? Number(Number(raw.vote_average).toFixed(1)) : 8.0;

  let director = "TBA";
  let cast = ["Featured Ensemble"];
  if (raw.credits) {
    const dirObj = (raw.credits.crew || []).find((c) => c.job === "Director");
    if (dirObj?.name) director = dirObj.name;
    const topCast = (raw.credits.cast || [])
      .slice(0, 6)
      .map((c) => c.name)
      .filter(Boolean);
    if (topCast.length > 0) cast = topCast;
  }

  let trailerUrl = "";
  if (raw.videos && Array.isArray(raw.videos.results)) {
    const trailer =
      raw.videos.results.find(
        (v) => v.site === "YouTube" && v.type === "Trailer" && v.official
      ) ||
      raw.videos.results.find((v) => v.site === "YouTube" && v.type === "Trailer") ||
      raw.videos.results.find((v) => v.site === "YouTube");
    if (trailer?.key) {
      trailerUrl = `https://www.youtube.com/watch?v=${trailer.key}`;
    }
  }

  const releaseDate = raw.release_date || "";
  const isFuture = releaseDate && releaseDate > new Date().toISOString().slice(0, 10);
  const resolvedStatus = status || (isFuture ? "upcoming" : "now_showing");

  return {
    id: `tmdb-${tmdbId}`,
    tmdbId,
    title: raw.title || raw.original_title || "Untitled",
    tagline:
      raw.tagline ||
      (raw.overview ? raw.overview.slice(0, 95).trim() + (raw.overview.length > 95 ? "..." : "") : "Now playing in luxury laser auditoriums."),
    genre: primaryGenre,
    subGenres: subGenres.length > 0 ? subGenres : [primaryGenre],
    rating,
    duration: formatRuntime(raw.runtime),
    language: mapLanguage(raw.original_language),
    releaseDate,
    status: resolvedStatus,
    isPremiere: resolvedStatus === "now_showing" && idx === 0,
    price: resolvedStatus === "now_showing" ? 2500 : 2200,
    posterUrl: raw.poster_path ? `${TMDB_IMG_POSTER}${raw.poster_path}` : "",
    backdropUrl: raw.backdrop_path ? `${TMDB_IMG_BACKDROP}${raw.backdrop_path}` : "",
    trailerUrl,
    posterGradient: GRADIENT_POOL[tmdbId % GRADIENT_POOL.length],
    accentColor: "#e50914",
    director,
    cast,
    synopsis: raw.overview || "A theatrical release now available for booking on CineBook.",
  };
}

async function fetchTmdbCatalog() {
  const [nowPlayingRes, upcomingRes] = await Promise.all([
    tmdbFetch("/movie/now_playing", { language: "en-US", page: 1 }),
    tmdbFetch("/movie/upcoming", { language: "en-US", page: 1 }),
  ]);

  const seen = new Set();
  const list = [];

  for (const [idx, item] of (nowPlayingRes.results || []).slice(0, 12).entries()) {
    if (!item?.id || seen.has(item.id)) continue;
    seen.add(item.id);
    list.push(normalizeTmdbMovie(item, "now_showing", idx));
  }

  for (const [idx, item] of (upcomingRes.results || []).slice(0, 8).entries()) {
    if (!item?.id || seen.has(item.id)) continue;
    seen.add(item.id);
    list.push(normalizeTmdbMovie(item, "upcoming", idx));
  }

  return list;
}

async function searchTmdbMovies(query, page = 1) {
  const data = await tmdbFetch("/search/movie", {
    query: String(query || "").trim(),
    include_adult: false,
    language: "en-US",
    page,
  });

  return (data.results || [])
    .slice(0, 16)
    .map((item, idx) => normalizeTmdbMovie(item, null, idx));
}

async function fetchTmdbMovieDetails(tmdbId) {
  const raw = await tmdbFetch(`/movie/${tmdbId}`, {
    language: "en-US",
    append_to_response: "credits,videos",
  });
  return normalizeTmdbMovie(raw, null, 0);
}

module.exports = {
  isTmdbConfigured,
  fetchTmdbCatalog,
  searchTmdbMovies,
  fetchTmdbMovieDetails,
};
