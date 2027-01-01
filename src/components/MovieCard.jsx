import React from 'react';
import { Star, Heart, Clock, Bell, Ticket } from 'lucide-react';

export default function MovieCard({
  movie,
  onSelectMovie,
  onBookMovie,
  isWatchlisted,
  onToggleWatchlist,
  notifiedMovies = [],
  onToggleNotify
}) {
  const isUpcoming = movie.status === 'upcoming';
  const isNotified = notifiedMovies.includes(movie.id);

  return (
    <div className="group relative flex flex-col overflow-hidden rounded-xl border border-[#252a3a] bg-[#171b26] transition duration-300 hover:-translate-y-1 hover:border-slate-600 hover:shadow-xl hover:shadow-black/50">
      {/* Poster Visual */}
      <div
        role="button"
        tabIndex={0}
        onClick={() => onSelectMovie(movie)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            onSelectMovie(movie);
          }
        }}
        className={`relative flex h-64 cursor-pointer flex-col justify-between overflow-hidden bg-gradient-to-br ${movie.posterGradient || 'from-slate-800 via-slate-900 to-black'} p-4 focus:outline-none focus:ring-2 focus:ring-inset focus:ring-[#e50914]`}
      >
        {movie.posterUrl && (
          <>
            <img
              src={movie.posterUrl}
              alt={movie.title}
              loading="lazy"
              className="absolute inset-0 h-full w-full object-cover transition duration-500 group-hover:scale-105"
            />
            <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/90 via-black/30 to-black/50" />
          </>
        )}
        <div className="z-10 flex items-center justify-between">
          <span className="inline-flex items-center gap-1 rounded-md bg-black/65 px-2 py-1 text-xs font-bold text-amber-400 backdrop-blur-sm">
            <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
            {Number(movie.rating || 0).toFixed(1)}
          </span>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onToggleWatchlist(movie.id);
            }}
            aria-label={isWatchlisted ? `Remove ${movie.title} from watchlist` : `Add ${movie.title} to watchlist`}
            className="rounded-full bg-black/60 p-2 text-white backdrop-blur-sm transition hover:bg-black"
          >
            <Heart
              className={`h-4 w-4 ${
                isWatchlisted ? 'fill-[#e50914] text-[#e50914]' : 'text-slate-200'
              }`}
            />
          </button>
        </div>

        <div className="z-10">
          <div className="mb-1.5 flex flex-wrap gap-1.5">
            <span className="rounded bg-black/50 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-slate-200">
              {movie.genre}
            </span>
            <span className="inline-flex items-center gap-1 rounded bg-black/50 px-2 py-0.5 text-[10px] text-slate-300">
              <Clock className="h-2.5 w-2.5" />
              {movie.duration}
            </span>
          </div>
          <h3 className="line-clamp-1 text-base font-bold text-white transition group-hover:text-amber-300">
            {movie.title}
          </h3>
        </div>
      </div>

      {/* Card Footer */}
      <div className="flex flex-1 flex-col justify-between p-3.5">
        <p className="mb-3 line-clamp-2 text-xs text-slate-400">{movie.tagline}</p>

        <div className="flex items-center justify-between gap-2 border-t border-[#252a3a] pt-2">
          <div>
            <span className="block text-[10px] uppercase tracking-wider text-slate-500">
              {isUpcoming ? 'Releases' : 'Ticket'}
            </span>
            <span className="text-sm font-bold text-white">
              {isUpcoming ? movie.releaseDate : `LKR ${Number(movie.price || 0).toLocaleString('en-LK', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`}
            </span>
          </div>

          {isUpcoming ? (
            <button
              onClick={() => onToggleNotify && onToggleNotify(movie.id)}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                isNotified
                  ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                  : 'bg-amber-500 text-slate-950 hover:bg-amber-400'
              }`}
            >
              <Bell className="h-3.5 w-3.5" />
              {isNotified ? 'Notified' : 'Notify Me'}
            </button>
          ) : (
            <button
              onClick={() => onBookMovie(movie)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#e50914] px-3.5 py-1.5 text-xs font-semibold text-white shadow-sm shadow-red-600/30 transition hover:bg-[#f40612]"
            >
              <Ticket className="h-3.5 w-3.5" />
              Book
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
