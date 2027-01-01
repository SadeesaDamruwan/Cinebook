import React, { useEffect, useState } from 'react';
import {
  Play,
  Ticket,
  Star,
  Calendar,
  Clock,
  Film,
  MapPin,
  Phone,
  Mail,
  Send,
  CheckCircle2,
  UserPlus,
  UserCheck,
  ArrowLeft,
  Sparkles,
  Award,
  Volume2
} from 'lucide-react';
import MovieCard from './MovieCard';
import { HALLS, SHOWTIME_DATES, ACTORS } from '../data/mockData';
import { moviesApi, contactApi } from '../services/api';

const CINEMA_LOCATIONS = [
  { id: 'c1', name: 'CineBook Downtown IMAX', address: '880 Premiere Blvd • City Center' },
  { id: 'c2', name: 'CineBook Harborfront', address: '210 Marina Walk • Waterfront' },
  { id: 'c3', name: 'CineBook Uptown Luxe', address: '45 Grand Avenue • Arts District' },
  { id: 'c4', name: 'CineBook Westside Plaza', address: '1200 Sunset Pkwy • Westside' }
];

/* 01 • HOME */
export function HomeView({
  movies,
  loading = false,
  onSelectMovie,
  onBookMovie,
  watchlist,
  onToggleWatchlist,
  notifiedMovies,
  onToggleNotify,
  navigate
}) {
  const featured = movies[0];
  const nowShowing = movies.filter((m) => m.status === 'now_showing');
  const upcoming = movies.filter((m) => m.status === 'upcoming').slice(0, 4);

  if (loading) {
    return (
      <div className="space-y-10 animate-pulse">
        <div className="h-80 rounded-2xl border border-[#252a3a] bg-[#12151e]" />
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {[1, 2, 3, 4].map((n) => (
            <div key={n} className="h-72 rounded-xl border border-[#252a3a] bg-[#12151e]" />
          ))}
        </div>
      </div>
    );
  }

  if (!featured) {
    return (
      <div className="rounded-2xl border border-[#252a3a] bg-[#12151e] p-12 text-center space-y-4">
        <Film className="mx-auto h-12 w-12 text-[#e50914]" />
        <h1 className="text-2xl font-bold text-white">No Movies Scheduled Yet</h1>
        <p className="mx-auto max-w-md text-sm text-slate-400">
          There are currently no movies in the catalog. Sign in as an administrator to publish titles and showtimes.
        </p>
        <button
          onClick={() => navigate('admin-login')}
          className="inline-flex items-center gap-2 rounded-xl bg-[#e50914] px-5 py-2.5 text-sm font-bold text-white transition hover:bg-[#f40612]"
        >
          Admin Login
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-12">
      {/* Hero Premiere Banner */}
      <section className="relative overflow-hidden rounded-2xl border border-[#252a3a] bg-gradient-to-r from-[#140c10] via-[#181524] to-[#0f172a] p-6 sm:p-10 lg:p-12">
        {featured.backdropUrl && (
          <>
            <img
              src={featured.backdropUrl}
              alt=""
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-25"
            />
            <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#090a0f] via-[#090a0f]/80 to-[#090a0f]/40" />
          </>
        )}
        <div className="relative z-10 flex flex-col justify-between gap-8 lg:flex-row lg:items-center">
          <div className="max-w-2xl space-y-5">
            <div className="inline-flex items-center gap-2 rounded-full border border-[#e50914]/40 bg-[#e50914]/15 px-3 py-1 text-xs font-bold uppercase tracking-widest text-red-400">
              <Sparkles className="h-3.5 w-3.5" />
              {featured.isPremiere ? 'Premiere Spotlight' : 'Featured Screening'} • {featured.genre}
            </div>
            <h1 className="text-3xl font-extrabold tracking-tight text-white sm:text-5xl">
              {featured.title}
            </h1>
            <p className="text-sm leading-relaxed text-slate-300 sm:text-base">
              {featured.synopsis}
            </p>
            <div className="flex flex-wrap items-center gap-4 text-xs font-medium text-slate-300">
              <span className="inline-flex items-center gap-1 font-bold text-amber-400">
                <Star className="h-4 w-4 fill-amber-400" /> {Number(featured.rating || 0).toFixed(1)}
              </span>
              <span>•</span>
              <span>{featured.duration}</span>
              <span>•</span>
              <span>{featured.language || 'English'}</span>
            </div>
            <div className="flex flex-wrap items-center gap-3 pt-2">
              <button
                onClick={() => onBookMovie(featured)}
                className="inline-flex items-center gap-2 rounded-xl bg-[#e50914] px-6 py-3 text-sm font-bold text-white shadow-lg shadow-red-600/30 transition hover:bg-[#f40612]"
              >
                <Ticket className="h-4 w-4" />
                Book Now — LKR {Number(featured.price || 0).toLocaleString('en-LK', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              </button>
              <button
                onClick={() => onSelectMovie(featured)}
                className="inline-flex items-center gap-2 rounded-xl border border-[#252a3a] bg-[#12151e]/90 px-5 py-3 text-sm font-semibold text-slate-200 transition hover:border-slate-500 hover:text-white"
              >
                <Play className="h-4 w-4 text-amber-400" />
                Details &amp; Trailer
              </button>
            </div>
          </div>

          {/* Unclipped Featured Poster Card */}
          <div
            className={`relative hidden h-72 w-52 shrink-0 flex-col justify-between overflow-hidden rounded-2xl border border-white/10 bg-gradient-to-br ${featured.posterGradient || 'from-amber-700 via-orange-900 to-stone-950'} p-5 shadow-2xl lg:flex`}
          >
            {featured.posterUrl && (
              <>
                <img
                  src={featured.posterUrl}
                  alt={featured.title}
                  className="absolute inset-0 h-full w-full object-cover"
                />
                <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/90 via-black/20 to-black/40" />
              </>
            )}
            <span className="relative z-10 self-start rounded-md bg-black/65 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-amber-300">
              {featured.status === 'upcoming' ? 'Coming Soon' : 'Now Playing'}
            </span>
            <div className="relative z-10 space-y-1">
              <span className="block text-[10px] font-semibold uppercase tracking-widest text-slate-300">
                {featured.director && featured.director !== 'TBA'
                  ? `Directed by ${featured.director}`
                  : featured.genre}
              </span>
              <span className="block line-clamp-2 text-sm font-bold text-white">
                {featured.title}
              </span>
            </div>
          </div>
        </div>

        {/* Subtle ambient glow */}
        <div className="pointer-events-none absolute -right-16 -top-16 h-80 w-80 rounded-full bg-red-600/15 blur-3xl" />
      </section>

      {/* Now Showing Row */}
      {nowShowing.length > 0 && (
        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-xl font-bold text-white">Now Showing</h2>
              <p className="text-xs text-slate-400">Select a title to view showtimes and reserve seats</p>
            </div>
            <button
              onClick={() => navigate('now-showing')}
              className="text-xs font-semibold text-[#e50914] hover:underline"
            >
              View All ({nowShowing.length}) →
            </button>
          </div>
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {nowShowing.map((movie) => (
              <MovieCard
                key={movie.id}
                movie={movie}
                onSelectMovie={onSelectMovie}
                onBookMovie={onBookMovie}
                isWatchlisted={watchlist.includes(movie.id)}
                onToggleWatchlist={onToggleWatchlist}
              />
            ))}
          </div>
        </section>
      )}

      {/* Upcoming Releases */}
      {upcoming.length > 0 && (
        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-xl font-bold text-white">Coming Soon</h2>
              <p className="text-xs text-slate-400">Set release alerts for upcoming titles</p>
            </div>
            <button
              onClick={() => navigate('upcoming')}
              className="text-xs font-semibold text-amber-400 hover:underline"
            >
              Explore Schedule →
            </button>
          </div>
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {upcoming.map((movie) => (
              <MovieCard
                key={movie.id}
                movie={movie}
                onSelectMovie={onSelectMovie}
                onBookMovie={onBookMovie}
                isWatchlisted={watchlist.includes(movie.id)}
                onToggleWatchlist={onToggleWatchlist}
                notifiedMovies={notifiedMovies}
                onToggleNotify={onToggleNotify}
              />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

/* 02, 03, 05 • CATALOG / UPCOMING / SEARCH */
export function MovieCatalogView({
  mode,
  movies,
  searchQuery,
  setSearchQuery,
  onSelectMovie,
  onBookMovie,
  watchlist,
  onToggleWatchlist,
  notifiedMovies,
  onToggleNotify
}) {
  const [selectedGenre, setSelectedGenre] = useState('All');
  const [sortBy, setSortBy] = useState('rating');
  const [tmdbResults, setTmdbResults] = useState([]);
  const [searchingTmdb, setSearchingTmdb] = useState(false);

  useEffect(() => {
    if (mode !== 'search') {
      setTmdbResults([]);
      return undefined;
    }
    const q = searchQuery.trim();
    if (q.length < 2) {
      setTmdbResults([]);
      setSearchingTmdb(false);
      return undefined;
    }

    let active = true;
    setSearchingTmdb(true);
    const timer = setTimeout(() => {
      moviesApi
        .tmdbSearch(q)
        .then((res) => {
          if (active && Array.isArray(res?.movies)) {
            setTmdbResults(res.movies);
          }
        })
        .catch(() => {
          if (active) setTmdbResults([]);
        })
        .finally(() => {
          if (active) setSearchingTmdb(false);
        });
    }, 350);

    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [mode, searchQuery]);

  const genres = ['All', 'Action', 'Sci-Fi', 'Drama', 'Thriller', 'Adventure', 'Animation', 'Comedy', 'Horror'];

  const combinedCatalog =
    mode === 'search' && searchQuery.trim().length >= 2 && tmdbResults.length > 0
      ? (() => {
          const seen = new Set();
          const merged = [];
          for (const item of [...tmdbResults, ...movies]) {
            if (!seen.has(item.id)) {
              seen.add(item.id);
              merged.push(item);
            }
          }
          return merged;
        })()
      : movies;

  let filtered = combinedCatalog.filter((m) => {
    if (mode === 'now-showing' && m.status !== 'now_showing') return false;
    if (mode === 'upcoming' && m.status !== 'upcoming') return false;
    if (
      selectedGenre !== 'All' &&
      m.genre !== selectedGenre &&
      !(Array.isArray(m.subGenres) && m.subGenres.includes(selectedGenre))
    ) {
      return false;
    }
    if (mode === 'search' && searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      const matchTitle = (m.title || '').toLowerCase().includes(q);
      const matchGenre = (m.genre || '').toLowerCase().includes(q);
      const matchCast = Array.isArray(m.cast) && m.cast.some((c) => c.toLowerCase().includes(q));
      const fromTmdb = tmdbResults.some((t) => t.id === m.id);
      return matchTitle || matchGenre || matchCast || fromTmdb;
    }
    return true;
  });

  filtered = [...filtered].sort((a, b) =>
    sortBy === 'rating' ? b.rating - a.rating : a.price - b.price
  );

  const titles = {
    'now-showing': { title: 'Now Showing', sub: 'Book tickets for screenings playing today' },
    upcoming: { title: 'Upcoming Movies', sub: 'Get notified the moment advance tickets go live' },
    search: {
      title: searchQuery ? `Search Results for "${searchQuery}"` : 'Browse & Search TMDB Movies',
      sub: searchingTmdb
        ? 'Searching The Movie Database (TMDB)...'
        : `${filtered.length} matching titles found (powered by TMDB)`
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 border-b border-[#252a3a] pb-5 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold text-white">{titles[mode].title}</h1>
          <p className="text-xs text-slate-400">{titles[mode].sub}</p>
        </div>

        {mode === 'search' && (
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Filter by title, cast, or genre..."
            className="w-full rounded-lg border border-[#252a3a] bg-[#12151e] px-3.5 py-2 text-sm text-white sm:w-72"
          />
        )}
      </div>

      {/* Filter Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          {genres.map((g) => (
            <button
              key={g}
              onClick={() => setSelectedGenre(g)}
              className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition ${
                selectedGenre === g
                  ? 'bg-[#e50914] text-white'
                  : 'border border-[#252a3a] bg-[#12151e] text-slate-300 hover:border-slate-600'
              }`}
            >
              {g}
            </button>
          ))}
        </div>

        <select
          value={sortBy}
          onChange={(e) => setSortBy(e.target.value)}
          className="rounded-lg border border-[#252a3a] bg-[#12151e] px-3 py-1.5 text-xs text-slate-200 focus:outline-none"
        >
          <option value="rating">Sort: Highest Rated</option>
          <option value="price">Sort: Lowest Ticket Price</option>
        </select>
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-[#252a3a] bg-[#12151e] p-12 text-center">
          <Film className="mx-auto h-10 w-10 text-slate-500 mb-3" />
          <h3 className="text-base font-semibold text-white">No matching movies found</h3>
          <p className="text-xs text-slate-400 mt-1">
            Try clearing your genre filter or searching with another keyword.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {filtered.map((movie) => (
            <MovieCard
              key={movie.id}
              movie={movie}
              onSelectMovie={onSelectMovie}
              onBookMovie={onBookMovie}
              isWatchlisted={watchlist.includes(movie.id)}
              onToggleWatchlist={onToggleWatchlist}
              notifiedMovies={notifiedMovies}
              onToggleNotify={onToggleNotify}
            />
          ))}
        </div>
      )}
    </div>
  );
}

/* 04 • MOVIE DETAILS */
export function MovieDetailsView({
  movie,
  reviews,
  onBookMovie,
  onSelectActor,
  navigate
}) {
  if (!movie) return null;
  const movieReviews = reviews.filter((r) => r.movieId === movie.id);

  return (
    <div className="space-y-8">
      <button
        onClick={() => navigate('now-showing')}
        className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-400 hover:text-white"
      >
        <ArrowLeft className="h-4 w-4" /> Back to Movies
      </button>

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
        {/* Left Poster */}
        <div className="lg:col-span-4">
          <div
            className={`relative flex h-96 flex-col justify-between overflow-hidden rounded-2xl border border-[#252a3a] bg-gradient-to-br ${movie.posterGradient || 'from-slate-800 via-slate-900 to-black'} p-6 shadow-2xl`}
          >
            {movie.posterUrl && (
              <>
                <img
                  src={movie.posterUrl}
                  alt={movie.title}
                  className="absolute inset-0 h-full w-full object-cover"
                />
                <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/90 via-black/25 to-black/50" />
              </>
            )}
            <div className="relative z-10 flex justify-between">
              <span className="rounded-md bg-black/65 px-2.5 py-1 text-xs font-bold text-amber-400">
                ★ {Number(movie.rating || 0).toFixed(1)} / 10
              </span>
              <span className="rounded-md bg-black/65 px-2.5 py-1 text-xs font-semibold text-slate-200">
                {movie.language}
              </span>
            </div>
            <div className="relative z-10">
              <p className="text-xs uppercase tracking-widest text-amber-300 font-semibold">
                {movie.genre}
              </p>
              <h2 className="text-2xl font-extrabold text-white mt-1">{movie.title}</h2>
              <p className="text-xs text-slate-300 mt-1 line-clamp-2">{movie.tagline}</p>
            </div>
          </div>
        </div>

        {/* Center Info & Trailer */}
        <div className="space-y-6 lg:col-span-5">
          <div>
            <h1 className="text-3xl font-extrabold text-white">{movie.title}</h1>
            <div className="mt-2 flex flex-wrap items-center gap-3 text-xs text-slate-400">
              <span className="inline-flex items-center gap-1">
                <Clock className="h-3.5 w-3.5 text-slate-300" /> {movie.duration}
              </span>
              <span>•</span>
              <span className="inline-flex items-center gap-1">
                <Calendar className="h-3.5 w-3.5 text-slate-300" /> {movie.releaseDate}
              </span>
              <span>•</span>
              <span>Directed by </span>
              <button
                onClick={() => onSelectActor(movie.director)}
                className="font-semibold text-amber-400 hover:underline"
              >
                {movie.director}
              </button>
            </div>
          </div>

          {/* Trailer Link Box */}
          <div className="relative overflow-hidden rounded-xl border border-[#252a3a] bg-[#12151e] p-5">
            <div className="flex items-center justify-between gap-4">
              <div>
                <span className="text-xs font-bold uppercase tracking-wider text-slate-400">
                  Official Trailer
                </span>
                <p className="mt-0.5 text-sm font-semibold text-white">
                  Watch trailer for {movie.title}
                </p>
              </div>
              <a
                href={
                  movie.trailerUrl ||
                  `https://www.youtube.com/results?search_query=${encodeURIComponent(`${movie.title} official trailer`)}`
                }
                target="_blank"
                rel="noopener noreferrer"
                aria-label={`Watch trailer for ${movie.title} on YouTube`}
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#e50914] text-white shadow-lg shadow-red-600/40 transition hover:scale-105"
              >
                <Play className="h-5 w-5 fill-white" />
              </a>
            </div>
          </div>

          <div>
            <h3 className="text-sm font-bold uppercase tracking-wider text-slate-300 mb-2">
              Synopsis
            </h3>
            <p className="text-sm leading-relaxed text-slate-300">{movie.synopsis}</p>
          </div>

          <div>
            <h3 className="text-sm font-bold uppercase tracking-wider text-slate-300 mb-2">
              Featured Cast (Click for Profile)
            </h3>
            <div className="flex flex-wrap gap-2">
              {movie.cast.map((actor) => (
                <button
                  key={actor}
                  onClick={() => onSelectActor(actor)}
                  className="rounded-lg border border-[#252a3a] bg-[#171b26] px-3 py-1.5 text-xs font-medium text-slate-200 transition hover:border-amber-500/50 hover:text-amber-300"
                >
                  {actor}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Right Ticket Box */}
        <div className="lg:col-span-3">
          <div className="rounded-2xl border border-[#252a3a] bg-[#171b26] p-6 space-y-5">
            <div className="flex items-baseline justify-between border-b border-[#252a3a] pb-4">
              <div>
                <span className="text-xs text-slate-400">Standard Ticket</span>
                <div className="text-3xl font-extrabold text-white">
                  LKR {Number(movie.price || 0).toLocaleString('en-LK', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </div>
              </div>
              <span className="rounded-full bg-emerald-500/15 px-2.5 py-1 text-xs font-semibold text-emerald-400">
                • Available
              </span>
            </div>

            <ul className="space-y-2 text-xs text-slate-300">
              <li>✓ Instant QR E-Ticket delivery</li>
              <li>✓ Free cancellation up to 2h prior</li>
              <li>✓ IMAX 3D & Dolby Atmos halls</li>
            </ul>

            <button
              onClick={() => onBookMovie(movie)}
              className="w-full rounded-xl bg-[#e50914] py-3 text-sm font-bold text-white shadow-lg shadow-red-600/30 transition hover:bg-[#f40612]"
            >
              Select Showtime & Seats
            </button>

            <button
              onClick={() => navigate('write-review')}
              className="w-full rounded-xl border border-[#252a3a] bg-[#12151e] py-2.5 text-xs font-semibold text-slate-300 hover:text-white"
            >
              Write a Review
            </button>
          </div>
        </div>
      </div>

      {/* Audience Reviews */}
      <section className="rounded-2xl border border-[#252a3a] bg-[#12151e] p-6 space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-base font-bold text-white">
            Audience Reviews ({movieReviews.length})
          </h3>
          <button
            onClick={() => navigate('write-review')}
            className="text-xs font-semibold text-[#e50914] hover:underline"
          >
            + Add Rating
          </button>
        </div>
        {movieReviews.length === 0 ? (
          <p className="text-xs text-slate-400">No reviews yet. Be the first to rate this film.</p>
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {movieReviews.map((rev) => (
              <div
                key={rev.id}
                className="rounded-xl border border-[#252a3a] bg-[#171b26] p-4 space-y-1.5"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-white">{rev.userName}</span>
                  <span className="text-xs font-bold text-amber-400">
                    {'★'.repeat(rev.rating)}
                  </span>
                </div>
                <p className="text-xs text-slate-300">{rev.comment}</p>
                <span className="block text-[10px] text-slate-500">{rev.date}</span>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

/* 06 • SHOWTIMES / SCHEDULE */
export function ShowtimesView({
  movies,
  halls = [],
  selectedMovie,
  setSelectedMovie,
  showtimes,
  onStartSeatSelection
}) {
  const [selectedDate, setSelectedDate] = useState('d1');
  const [selectedCinemaId, setSelectedCinemaId] = useState(CINEMA_LOCATIONS[0].id);
  const activeMovie = selectedMovie || movies[0];
  const hallCatalog = halls.length > 0 ? halls : HALLS;
  const selectedCinema =
    CINEMA_LOCATIONS.find((c) => c.id === selectedCinemaId) || CINEMA_LOCATIONS[0];

  if (!activeMovie) {
    return (
      <div className="rounded-2xl border border-[#252a3a] bg-[#12151e] p-12 text-center space-y-3">
        <Calendar className="mx-auto h-10 w-10 text-slate-500" />
        <h2 className="text-lg font-bold text-white">No Showtimes Available</h2>
        <p className="text-xs text-slate-400">
          Add movies and showtimes from the Admin Panel to display schedules here.
        </p>
      </div>
    );
  }

  const movieShowtimes = showtimes.filter(
    (st) => st.movieId === activeMovie.id && st.dateId === selectedDate
  );
  const fallbackShowtimes =
    movieShowtimes.length > 0
      ? movieShowtimes
      : hallCatalog.map((h, idx) => ({
          id: `auto-${activeMovie.id}-${h.id}`,
          movieId: activeMovie.id,
          hallId: h.id,
          dateId: selectedDate,
          times:
            idx === 0
              ? ['11:00 AM', '03:00 PM', '07:00 PM', '10:15 PM']
              : idx === 1
              ? ['12:30 PM', '04:30 PM', '08:30 PM']
              : ['01:30 PM', '05:45 PM', '09:30 PM']
        }));

  const selectableMovies = movies.some((m) => m.id === activeMovie.id)
    ? movies
    : [activeMovie, ...movies];

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 border-b border-[#252a3a] pb-5 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold text-white">Showtimes & Cinema Schedule</h1>
          <p className="text-xs text-slate-400">
            Choose your cinema location, date, auditorium format, and screening time
          </p>
        </div>

        {/* Movie Selector */}
        <select
          value={activeMovie.id}
          onChange={(e) => {
            const found = selectableMovies.find((m) => m.id === e.target.value);
            if (found) setSelectedMovie(found);
          }}
          className="rounded-xl border border-[#252a3a] bg-[#171b26] px-4 py-2.5 text-sm font-semibold text-white focus:border-[#e50914] focus:outline-none"
        >
          {selectableMovies.map((m) => (
            <option key={m.id} value={m.id}>
              {m.title} ({m.genre})
            </option>
          ))}
        </select>
      </div>

      {/* Cinema Location Selector */}
      <div className="space-y-2">
        <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-400">
          <MapPin className="h-3.5 w-3.5 text-[#e50914]" />
          Choose Cinema Location
        </div>
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
          {CINEMA_LOCATIONS.map((cinema) => {
            const active = cinema.id === selectedCinemaId;
            return (
              <button
                key={cinema.id}
                type="button"
                onClick={() => setSelectedCinemaId(cinema.id)}
                className={`rounded-xl border p-3.5 text-left transition ${
                  active
                    ? 'border-[#e50914] bg-[#e50914]/15 text-white shadow-md shadow-red-600/15'
                    : 'border-[#252a3a] bg-[#12151e] text-slate-300 hover:border-slate-600'
                }`}
              >
                <div className="text-xs font-bold text-white">{cinema.name}</div>
                <div className="mt-0.5 text-[11px] text-slate-400">{cinema.address}</div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Date Tabs */}
      <div className="flex gap-2.5 overflow-x-auto pb-1">
        {SHOWTIME_DATES.map((d) => {
          const active = selectedDate === d.id;
          return (
            <button
              key={d.id}
              onClick={() => setSelectedDate(d.id)}
              className={`min-w-[100px] rounded-xl border px-4 py-2.5 text-left transition ${
                active
                  ? 'border-[#e50914] bg-[#e50914] text-white shadow-lg shadow-red-600/25'
                  : 'border-[#252a3a] bg-[#12151e] text-slate-300 hover:border-slate-600'
              }`}
            >
              <div className="text-xs font-bold">{d.label}</div>
              <div className={`text-[11px] ${active ? 'text-red-100' : 'text-slate-500'}`}>
                {d.sub}
              </div>
            </button>
          );
        })}
      </div>

      {/* Halls & Time Slots */}
      {fallbackShowtimes.length === 0 ? (
        <div className="rounded-2xl border border-[#252a3a] bg-[#12151e] p-10 text-center space-y-2">
          <Calendar className="mx-auto h-8 w-8 text-slate-500" />
          <p className="text-sm font-semibold text-white">No showtimes scheduled for this title</p>
          <p className="text-xs text-slate-400">Try choosing another movie or check back later.</p>
        </div>
      ) : (
        <div className="space-y-4">
          {fallbackShowtimes.map((st) => {
            const hall = hallCatalog.find((h) => h.id === st.hallId) || hallCatalog[0];
            const dateObj = SHOWTIME_DATES.find((d) => d.id === selectedDate);
            return (
              <div
                key={st.id}
                className="rounded-2xl border border-[#252a3a] bg-[#171b26] p-5 space-y-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-base font-bold text-white">{hall.name}</h3>
                    <p className="text-xs text-slate-400">{hall.format} • Reserved Seating</p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 text-xs font-bold">
                    <span className="rounded-lg bg-[#12151e] px-2.5 py-1 text-slate-200">
                      Standard: LKR {Number(hall.basePrice || 0).toLocaleString('en-LK')}
                    </span>
                    <span className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-2.5 py-1 text-amber-300">
                      VIP Seats: LKR {Number(hall.vipPrice || (hall.basePrice || 0) + 1000).toLocaleString('en-LK')}
                    </span>
                    <span className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-2.5 py-1 text-rose-300">
                      Couple Box: LKR {Number(hall.boxPrice || (hall.basePrice || 0) * 2.5).toLocaleString('en-LK')}
                    </span>
                  </div>
                </div>

                <div className="flex flex-wrap gap-3">
                  {st.times.map((time) => (
                    <button
                      key={time}
                      onClick={() =>
                        onStartSeatSelection({
                          movie: activeMovie,
                          cinema: selectedCinema.name,
                          hall,
                          date: `${dateObj.label} (${dateObj.sub})`,
                          time
                        })
                      }
                      className="rounded-xl border border-[#252a3a] bg-[#12151e] px-5 py-2.5 text-sm font-semibold text-slate-100 transition hover:border-[#e50914] hover:bg-[#e50914] hover:text-white"
                    >
                      {time}
                    </button>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

/* 07 • ACTOR & DIRECTOR PROFILE */
export function ActorProfileView({
  actorName,
  movies,
  onSelectMovie,
  onBookMovie,
  watchlist,
  onToggleWatchlist
}) {
  const storageKey = `cinebook_follow_${actorName || 'default'}`;
  const [followed, setFollowed] = useState(() => {
    try {
      return localStorage.getItem(storageKey) === '1';
    } catch {
      return false;
    }
  });

  useEffect(() => {
    try {
      setFollowed(localStorage.getItem(storageKey) === '1');
    } catch {
      setFollowed(false);
    }
  }, [storageKey]);

  const toggleFollow = () => {
    setFollowed((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(storageKey, next ? '1' : '0');
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  };

  const profile = ACTORS[actorName] || {
    name: actorName || 'Timothée Chalamet',
    role: 'Featured Talent • CineBook Spotlight',
    initials: (actorName || 'TC')
      .split(' ')
      .map((n) => n[0])
      .join('')
      .slice(0, 2),
    bio: 'Internationally recognized artist featured in CineBook’s Midnight Premiere collection.',
    credits: ['m1', 'm2', 'm3']
  };

  const filmography = movies.filter(
    (m) =>
      profile.credits.includes(m.id) ||
      m.cast.includes(profile.name) ||
      m.director === profile.name
  );

  return (
    <div className="space-y-8">
      <div className="flex flex-col justify-between gap-6 rounded-2xl border border-[#252a3a] bg-[#171b26] p-6 sm:flex-row sm:items-center">
        <div className="flex items-center gap-5">
          <div className="flex h-20 w-20 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-[#e50914] to-amber-600 text-2xl font-extrabold text-white">
            {profile.initials}
          </div>
          <div>
            <h1 className="text-2xl font-extrabold text-white">{profile.name}</h1>
            <p className="text-xs font-semibold text-amber-400 mt-0.5">{profile.role}</p>
            <p className="text-xs text-slate-300 mt-2 max-w-2xl leading-relaxed">{profile.bio}</p>
          </div>
        </div>

        <button
          onClick={toggleFollow}
          className={`inline-flex items-center gap-2 self-start rounded-xl px-5 py-2.5 text-xs font-bold transition sm:self-center ${
            followed
              ? 'border border-emerald-500/40 bg-emerald-500/15 text-emerald-300'
              : 'bg-[#e50914] text-white hover:bg-[#f40612]'
          }`}
        >
          {followed ? <UserCheck className="h-4 w-4" /> : <UserPlus className="h-4 w-4" />}
          {followed ? 'Following' : 'Follow'}
        </button>
      </div>

      <div className="space-y-4">
        <h2 className="text-lg font-bold text-white">Filmography on CineBook</h2>
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {filmography.map((movie) => (
            <MovieCard
              key={movie.id}
              movie={movie}
              onSelectMovie={onSelectMovie}
              onBookMovie={onBookMovie}
              isWatchlisted={watchlist.includes(movie.id)}
              onToggleWatchlist={onToggleWatchlist}
            />
          ))}
        </div>
      </div>
    </div>
  );
}

/* 08 • ABOUT US */
export function AboutUsView({ navigate }) {
  return (
    <div className="space-y-8">
      <div className="rounded-2xl border border-[#252a3a] bg-gradient-to-br from-[#171b26] to-[#0f1219] p-8 sm:p-10">
        <span className="text-xs font-bold uppercase tracking-widest text-[#e50914]">
          Redefining Luxury Cinema Since 2018
        </span>
        <h1 className="mt-2 text-3xl font-extrabold text-white sm:text-4xl">
          Engineered for Pure Theatrical Immersion
        </h1>
        <p className="mt-4 max-w-3xl text-sm leading-relaxed text-slate-300">
          CineBook combines dual-laser IMAX projection, 64-channel Dolby Atmos acoustics, and heated Italian leather recliners with frictionless digital seat selection.
        </p>

        <div className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="rounded-xl border border-[#252a3a] bg-[#12151e] p-5">
            <Award className="h-6 w-6 text-amber-400 mb-2" />
            <div className="text-3xl font-extrabold text-white">12</div>
            <div className="text-xs text-slate-400">IMAX & Laser Auditoriums</div>
          </div>
          <div className="rounded-xl border border-[#252a3a] bg-[#12151e] p-5">
            <Volume2 className="h-6 w-6 text-[#e50914] mb-2" />
            <div className="text-3xl font-extrabold text-white">64-Ch</div>
            <div className="text-xs text-slate-400">Dolby Atmos Spatial Audio</div>
          </div>
          <div className="rounded-xl border border-[#252a3a] bg-[#12151e] p-5">
            <Star className="h-6 w-6 text-emerald-400 mb-2" />
            <div className="text-3xl font-extrabold text-white">4.9 ★</div>
            <div className="text-xs text-slate-400">Verified Guest Rating</div>
          </div>
        </div>

        <div className="mt-8">
          <button
            onClick={() => navigate('showtimes')}
            className="rounded-xl bg-[#e50914] px-6 py-3 text-sm font-bold text-white hover:bg-[#f40612]"
          >
            Explore Our Halls & Showtimes
          </button>
        </div>
      </div>
    </div>
  );
}

/* 09 • CONTACT US */
export function ContactUsView() {
  const topics = [
    {
      id: 'Booking Support',
      title: 'Booking Support',
      desc: 'Seat changes, refunds, Stripe receipts, or QR E-Ticket help',
      badge: 'Fastest Reply'
    },
    {
      id: 'Private Hall Rental',
      title: 'Private Hall Rental',
      desc: 'Corporate premieres, birthday screenings & VIP auditorium hire',
      badge: 'Events'
    },
    {
      id: 'Lost & Found',
      title: 'Lost & Found',
      desc: 'Report misplaced items left in an auditorium or lounge',
      badge: 'Guest Care'
    },
    {
      id: 'Feedback',
      title: 'Feedback',
      desc: 'Share suggestions on sound, projection, seating, or service',
      badge: 'Experience'
    }
  ];

  const [submitted, setSubmitted] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const [form, setForm] = useState({
    name: '',
    email: '',
    phone: '',
    bookingRef: '',
    subject: 'Booking Support',
    message: ''
  });

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSending(true);
    try {
      await contactApi.send(form);
      setSubmitted(true);
    } catch (err) {
      setError(err.message || 'Could not send your message. Please try again.');
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="space-y-8">
      {/* Concierge Hero Banner */}
      <section className="relative overflow-hidden rounded-2xl border border-[#252a3a] bg-gradient-to-r from-[#140c10] via-[#171b26] to-[#0f172a] p-6 sm:p-10">
        <div className="relative z-10 flex flex-col justify-between gap-4 md:flex-row md:items-end">
          <div className="max-w-2xl space-y-2.5">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#e50914]/40 bg-[#e50914]/15 px-3 py-1 text-[11px] font-bold uppercase tracking-widest text-red-300">
              <Sparkles className="h-3.5 w-3.5" /> CineBook Guest Concierge
            </span>
            <h1 className="text-3xl font-extrabold tracking-tight text-white sm:text-4xl">
              How Can We Elevate Your Cinema Visit?
            </h1>
            <p className="text-sm leading-relaxed text-slate-300">
              Choose a department below and send your inquiry directly to our concierge desk. Every message is delivered straight to our management inbox with an automatic confirmation receipt.
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-2.5 text-xs font-semibold text-emerald-300">
            <span className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse" />
            Avg. Response Time: Under 2 Hours
          </div>
        </div>
        <div className="pointer-events-none absolute -right-16 -top-16 h-64 w-64 rounded-full bg-[#e50914]/15 blur-3xl" />
      </section>

      {/* Interactive Topic Quick-Select Cards */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {topics.map((t) => {
          const active = form.subject === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => {
                setForm((prev) => ({ ...prev, subject: t.id }));
                if (submitted) setSubmitted(false);
              }}
              className={`rounded-2xl border p-4 text-left transition ${
                active
                  ? 'border-[#e50914] bg-[#e50914]/15 shadow-lg shadow-red-600/15'
                  : 'border-[#252a3a] bg-[#12151e] hover:border-slate-600 hover:bg-[#171b26]'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-bold text-white">{t.title}</span>
                <span
                  className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                    active
                      ? 'bg-[#e50914] text-white'
                      : 'bg-white/5 text-slate-400'
                  }`}
                >
                  {t.badge}
                </span>
              </div>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-400">{t.desc}</p>
            </button>
          );
        })}
      </div>

      {/* Main 2-Column Layout */}
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
        {/* Left: Direct Concierge Info */}
        <div className="space-y-5 lg:col-span-5">
          <div className="rounded-2xl border border-[#252a3a] bg-[#171b26] p-6 space-y-5">
            <div>
              <h2 className="text-lg font-bold text-white">Direct Concierge Desk</h2>
              <p className="mt-1 text-xs text-slate-400">
                Reach our team across all four CineBook luxury multiplex locations.
              </p>
            </div>

            <div className="space-y-3.5 text-xs text-slate-300">
              <div className="flex items-start gap-3 rounded-xl border border-[#252a3a] bg-[#12151e] p-3.5">
                <Mail className="h-4 w-4 shrink-0 text-emerald-400 mt-0.5" />
                <div>
                  <div className="font-bold text-white">Direct Email</div>
                  <div className="text-slate-400">sadisazoome@gmail.com</div>
                </div>
              </div>

              <div className="flex items-start gap-3 rounded-xl border border-[#252a3a] bg-[#12151e] p-3.5">
                <Phone className="h-4 w-4 shrink-0 text-amber-400 mt-0.5" />
                <div>
                  <div className="font-bold text-white">Box Office Hotline</div>
                  <div className="text-slate-400">+94 11 234 8890 • Daily 10:00 AM – 11:30 PM</div>
                </div>
              </div>

              <div className="flex items-start gap-3 rounded-xl border border-[#252a3a] bg-[#12151e] p-3.5">
                <MapPin className="h-4 w-4 shrink-0 text-[#e50914] mt-0.5" />
                <div>
                  <div className="font-bold text-white">Flagship Multiplex</div>
                  <div className="text-slate-400">880 Premiere Boulevard, Downtown Arts District</div>
                </div>
              </div>
            </div>

            <div className="border-t border-[#252a3a] pt-4">
              <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-2.5">
                Our Cinema Locations
              </div>
              <div className="flex flex-wrap gap-2">
                {CINEMA_LOCATIONS.map((c) => (
                  <span
                    key={c.id}
                    className="rounded-lg border border-[#252a3a] bg-[#12151e] px-2.5 py-1 text-[11px] font-medium text-slate-300"
                  >
                    {c.name}
                  </span>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Right: Contact Form */}
        <div className="lg:col-span-7">
          <div className="rounded-2xl border border-[#252a3a] bg-[#171b26] p-6 sm:p-8 shadow-xl">
            {submitted ? (
              <div className="py-10 text-center space-y-4">
                <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-emerald-500/15 border border-emerald-500/40">
                  <CheckCircle2 className="h-8 w-8 text-emerald-400" />
                </div>
                <h3 className="text-xl font-extrabold text-white">Inquiry Delivered!</h3>
                <p className="mx-auto max-w-md text-xs leading-relaxed text-slate-300">
                  Thank you, <strong className="text-white">{form.name}</strong>. Your{' '}
                  <strong className="text-amber-300">{form.subject}</strong> message has been emailed
                  to our CineBook Concierge desk, and a confirmation receipt has been sent to{' '}
                  <span className="text-white">{form.email}</span>.
                </p>
                <button
                  onClick={() => {
                    setSubmitted(false);
                    setForm({
                      name: '',
                      email: '',
                      phone: '',
                      bookingRef: '',
                      subject: 'Booking Support',
                      message: ''
                    });
                  }}
                  className="rounded-xl border border-[#252a3a] bg-[#12151e] px-5 py-2.5 text-xs font-bold text-white transition hover:border-slate-500"
                >
                  Send Another Message
                </button>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-4">
                <div className="flex items-center justify-between border-b border-[#252a3a] pb-4">
                  <div>
                    <h2 className="text-lg font-bold text-white">Send Us a Message</h2>
                    <p className="text-xs text-slate-400">
                      Department:{' '}
                      <span className="font-semibold text-amber-400">{form.subject}</span>
                    </p>
                  </div>
                </div>

                {error && (
                  <div className="rounded-xl border border-red-500/40 bg-red-500/10 p-3 text-xs text-red-300">
                    {error}
                  </div>
                )}

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                      Full Name *
                    </label>
                    <input
                      required
                      type="text"
                      value={form.name}
                      onChange={(e) => setForm({ ...form, name: e.target.value })}
                      placeholder="Your full name"
                      className="w-full rounded-xl border border-[#252a3a] bg-[#12151e] px-3.5 py-2.5 text-sm text-white focus:border-[#e50914] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                      Email Address *
                    </label>
                    <input
                      required
                      type="email"
                      value={form.email}
                      onChange={(e) => setForm({ ...form, email: e.target.value })}
                      placeholder="you@example.com"
                      className="w-full rounded-xl border border-[#252a3a] bg-[#12151e] px-3.5 py-2.5 text-sm text-white focus:border-[#e50914] focus:outline-none"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                      Topic *
                    </label>
                    <select
                      value={form.subject}
                      onChange={(e) => setForm({ ...form, subject: e.target.value })}
                      className="w-full rounded-xl border border-[#252a3a] bg-[#12151e] px-3.5 py-2.5 text-sm text-white focus:border-[#e50914] focus:outline-none"
                    >
                      {topics.map((t) => (
                        <option key={t.id} value={t.id}>
                          {t.title}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                      {form.subject === 'Booking Support'
                        ? 'Booking Reference (Optional)'
                        : 'Phone Number (Optional)'}
                    </label>
                    {form.subject === 'Booking Support' ? (
                      <input
                        type="text"
                        value={form.bookingRef}
                        onChange={(e) => setForm({ ...form, bookingRef: e.target.value })}
                        placeholder="e.g., CB-726253"
                        className="w-full rounded-xl border border-[#252a3a] bg-[#12151e] px-3.5 py-2.5 font-mono text-sm text-white focus:border-[#e50914] focus:outline-none"
                      />
                    ) : (
                      <input
                        type="tel"
                        value={form.phone}
                        onChange={(e) => setForm({ ...form, phone: e.target.value })}
                        placeholder="+94 77 123 4567"
                        className="w-full rounded-xl border border-[#252a3a] bg-[#12151e] px-3.5 py-2.5 text-sm text-white focus:border-[#e50914] focus:outline-none"
                      />
                    )}
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                    Message *
                  </label>
                  <textarea
                    required
                    minLength={5}
                    rows={4}
                    value={form.message}
                    onChange={(e) => setForm({ ...form, message: e.target.value })}
                    placeholder="Tell us how we can make your CineBook visit seamless..."
                    className="w-full rounded-xl border border-[#252a3a] bg-[#12151e] px-3.5 py-2.5 text-sm text-white focus:border-[#e50914] focus:outline-none"
                  />
                </div>

                <button
                  type="submit"
                  disabled={sending}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#e50914] px-6 py-3 text-sm font-bold text-white shadow-lg shadow-red-600/25 transition hover:bg-[#f40612] disabled:opacity-50 sm:w-auto"
                >
                  <Send className="h-4 w-4" />
                  {sending ? 'Sending to Concierge...' : 'Send Message'}
                </button>
              </form>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

/* 10 • 404 / ERROR PAGE */
export function NotFoundView({ navigate }) {
  return (
    <div className="rounded-2xl border border-[#252a3a] bg-[#171b26] p-12 text-center space-y-4">
      <div className="text-6xl font-black text-[#e50914]">404</div>
      <h1 className="text-2xl font-bold text-white">Scene Not Found</h1>
      <p className="mx-auto max-w-md text-xs text-slate-400">
        The reel or page you requested isn’t on our current schedule. Return to the lobby to browse tonight’s premieres.
      </p>
      <button
        onClick={() => navigate('home')}
        className="rounded-xl bg-[#e50914] px-6 py-2.5 text-sm font-bold text-white hover:bg-[#f40612]"
      >
        Back to Home
      </button>
    </div>
  );
}
