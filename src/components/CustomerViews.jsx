import React, { useEffect, useState } from 'react';
import {
  Heart,
  Bell,
  CheckCircle2,
  XCircle,
  Sparkles,
  Plus,
  Flag,
  Pencil,
  Trash2
} from 'lucide-react';
import MovieCard from './MovieCard';
import { reportsApi, usersApi } from '../services/api';

export function MyBookingsView({
  bookings,
  onSelectTicket,
  onOpenCancelModal,
  navigate
}) {
  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between border-b border-[#252a3a] pb-4">
        <div>
          <h1 className="text-2xl font-bold text-white">My Bookings</h1>
          <p className="text-xs text-slate-400">Active E-Tickets and past screening history</p>
        </div>
        <button
          onClick={() => navigate('now-showing')}
          className="inline-flex items-center gap-1.5 rounded-xl bg-[#e50914] px-4 py-2 text-xs font-bold text-white hover:bg-[#f40612]"
        >
          <Plus className="h-4 w-4" /> New Booking
        </button>
      </div>

      {bookings.length === 0 ? (
        <div className="rounded-2xl border border-[#252a3a] bg-[#171b26] p-12 text-center space-y-3">
          <p className="text-sm font-semibold text-white">No bookings yet</p>
          <p className="text-xs text-slate-400">
            Browse movies currently playing to reserve your seats.
          </p>
          <button
            onClick={() => navigate('now-showing')}
            className="mt-2 inline-flex items-center gap-1.5 rounded-xl bg-[#e50914] px-4 py-2 text-xs font-bold text-white hover:bg-[#f40612]"
          >
            Browse Now Showing
          </button>
        </div>
      ) : (
        <div className="space-y-3">
          {bookings.map((b) => (
            <div
              key={b.id}
              className="flex flex-col justify-between gap-4 rounded-2xl border border-[#252a3a] bg-[#171b26] p-5 sm:flex-row sm:items-center"
            >
              <div className="space-y-1">
                <div className="flex items-center gap-2.5">
                  <span className="font-mono text-xs font-bold text-amber-400">{b.id}</span>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                      b.status === 'Confirmed'
                        ? 'bg-emerald-500/15 text-emerald-400'
                        : b.status === 'Cancelled'
                        ? 'bg-red-500/15 text-red-400'
                        : 'bg-slate-700/60 text-slate-300'
                    }`}
                  >
                    {b.status}
                  </span>
                </div>
                <h3 className="text-base font-bold text-white">{b.movieTitle}</h3>
                <p className="text-xs text-slate-400">
                  {b.hallName} • {b.date} • {b.time} • Seats:{' '}
                  <span className="font-semibold text-white">{b.seats.join(', ')}</span>
                </p>
              </div>

              <div className="flex items-center gap-2.5">
                <span className="mr-2 text-sm font-extrabold text-white">LKR {Number(b.total || 0).toLocaleString('en-LK', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                <button
                  onClick={() => onSelectTicket(b)}
                  className="rounded-lg border border-[#252a3a] bg-[#12151e] px-3 py-1.5 text-xs font-semibold text-slate-200 hover:border-slate-500"
                >
                  E-Ticket
                </button>
                {b.status === 'Confirmed' && (
                  <button
                    onClick={() => onOpenCancelModal(b)}
                    className="rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-1.5 text-xs font-semibold text-red-400 hover:bg-red-500/20"
                  >
                    Cancel Booking
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function CancelBookingView({ booking, onConfirmCancel, navigate }) {
  const [reason, setReason] = useState('Schedule conflict');
  const [cancelError, setCancelError] = useState('');
  const [cancelling, setCancelling] = useState(false);

  if (!booking) return null;

  const handleConfirm = async () => {
    setCancelError('');
    setCancelling(true);
    try {
      await onConfirmCancel(booking.id, reason);
    } catch (err) {
      setCancelError(err.message || 'Could not cancel booking');
    } finally {
      setCancelling(false);
    }
  };

  return (
    <div className="mx-auto max-w-lg rounded-2xl border border-[#252a3a] bg-[#171b26] p-6 space-y-5">
      <h1 className="text-xl font-bold text-white">Cancel Booking</h1>
      {cancelError && (
        <div className="rounded-lg border border-red-500/40 bg-red-500/10 p-3 text-xs text-red-300">
          {cancelError}
        </div>
      )}
      <div className="rounded-xl border border-[#252a3a] bg-[#12151e] p-4 text-xs space-y-1">
        <div className="font-bold text-white text-sm">
          {booking.movieTitle} ({booking.id})
        </div>
        <div className="text-slate-400">
          {booking.hallName} • {booking.date} at {booking.time}
        </div>
        <div className="text-amber-400 font-semibold">Seats: {booking.seats.join(', ')}</div>
      </div>

      <div>
        <label className="block text-xs font-semibold text-slate-300 mb-1">
          Reason for Cancellation
        </label>
        <select
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          className="w-full rounded-lg border border-[#252a3a] bg-[#12151e] px-3 py-2 text-sm text-white"
        >
          <option>Schedule conflict</option>
          <option>Booked wrong date or hall</option>
          <option>Change in group size</option>
        </select>
      </div>

      <p className="text-xs text-slate-400">
        Full refund of <span className="font-bold text-white">LKR {Number(booking.total || 0).toLocaleString('en-LK', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>{' '}
        will be credited back to your original payment method.
      </p>

      <div className="flex gap-3">
        <button
          disabled={cancelling}
          onClick={handleConfirm}
          className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#e50914] py-2.5 text-xs font-bold text-white hover:bg-[#f40612] disabled:opacity-50"
        >
          <XCircle className="h-4 w-4" /> {cancelling ? 'Cancelling...' : 'Confirm Cancellation'}
        </button>
        <button
          onClick={() => navigate('my-bookings')}
          className="flex-1 rounded-xl border border-[#252a3a] bg-[#12151e] py-2.5 text-xs font-bold text-slate-300"
        >
          Keep Ticket
        </button>
      </div>
    </div>
  );
}

export function UserProfileView({ currentUser, onUpdateUser, navigate }) {
  const [name, setName] = useState(currentUser?.name || '');
  const [email, setEmail] = useState(currentUser?.email || '');
  const [saved, setSaved] = useState(false);
  const [profileError, setProfileError] = useState('');

  const [reportedUserId, setReportedUserId] = useState('');
  const [reason, setReason] = useState('');
  const [details, setDetails] = useState('');
  const [myReports, setMyReports] = useState([]);
  const [reportMsg, setReportMsg] = useState('');
  const [reportError, setReportError] = useState('');

  useEffect(() => {
    setName(currentUser?.name || '');
    setEmail(currentUser?.email || '');
    if (!currentUser) {
      setMyReports([]);
      return;
    }
    reportsApi
      .getMyReports()
      .then((res) => setMyReports(res.reports || []))
      .catch(() => {});
  }, [currentUser]);

  if (!currentUser) {
    return (
      <div className="mx-auto max-w-md rounded-2xl border border-[#252a3a] bg-[#171b26] p-8 text-center space-y-4">
        <h1 className="text-xl font-bold text-white">Sign In Required</h1>
        <p className="text-xs text-slate-400">
          Please sign in to view and manage your CineBook profile.
        </p>
        <button
          onClick={() => navigate && navigate('login')}
          className="rounded-xl bg-[#e50914] px-6 py-2.5 text-xs font-bold text-white hover:bg-[#f40612]"
        >
          Sign In
        </button>
      </div>
    );
  }

  const handleSave = async (e) => {
    e.preventDefault();
    setProfileError('');
    setSaved(false);
    try {
      const res = await usersApi.updateMe({ name, email });
      onUpdateUser(res.user);
      setSaved(true);
      setTimeout(() => setSaved(false), 2500);
    } catch (err) {
      setProfileError(err.message);
    }
  };

  const handleReportSubmit = async (e) => {
    e.preventDefault();
    setReportError('');
    setReportMsg('');
    try {
      await reportsApi.createReport({ reportedUserId, reason, details });
      setReportedUserId('');
      setReason('');
      setDetails('');
      setReportMsg('Report submitted to moderation.');
      const res = await reportsApi.getMyReports();
      setMyReports(res.reports || []);
    } catch (err) {
      setReportError(err.message);
    }
  };

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div className="rounded-2xl border border-[#252a3a] bg-[#171b26] p-6 sm:p-8 space-y-6">
        <div className="flex items-center justify-between border-b border-[#252a3a] pb-4">
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-[#e50914] text-lg font-extrabold text-white">
              {(name || 'U').charAt(0).toUpperCase()}
            </div>
            <div>
              <h1 className="text-xl font-bold text-white">User Profile</h1>
              <p className="text-xs text-slate-400">
                Role:{' '}
                <span className="uppercase text-amber-400">
                  {currentUser?.role || 'customer'}
                </span>
              </p>
            </div>
          </div>
          {saved && (
            <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-400">
              <CheckCircle2 className="h-4 w-4" /> Changes Saved
            </span>
          )}
        </div>

        {profileError && (
          <div className="rounded-lg border border-red-500/40 bg-red-500/10 p-3 text-xs text-red-300">
            {profileError}
          </div>
        )}

        <form onSubmit={handleSave} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1">Full Name</label>
            <input
              required
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full rounded-lg border border-[#252a3a] bg-[#12151e] px-3.5 py-2.5 text-sm text-white"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1">Email Address</label>
            <input
              required
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full rounded-lg border border-[#252a3a] bg-[#12151e] px-3.5 py-2.5 text-sm text-white"
            />
          </div>
          <button
            type="submit"
            className="rounded-xl bg-[#e50914] px-6 py-2.5 text-sm font-bold text-white hover:bg-[#f40612]"
          >
            Save Changes
          </button>
        </form>
      </div>

      <div className="rounded-2xl border border-[#252a3a] bg-[#171b26] p-6 sm:p-8 space-y-5">
        <div className="flex items-center gap-2 border-b border-[#252a3a] pb-3">
          <Flag className="h-4 w-4 text-amber-400" />
          <h2 className="text-lg font-bold text-white">Report a User</h2>
        </div>

        {reportError && (
          <div className="rounded-lg border border-red-500/40 bg-red-500/10 p-3 text-xs text-red-300">
            {reportError}
          </div>
        )}
        {reportMsg && (
          <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-3 text-xs text-emerald-300">
            {reportMsg}
          </div>
        )}

        <form onSubmit={handleReportSubmit} className="space-y-3">
          <input
            required
            type="text"
            value={reportedUserId}
            onChange={(e) => setReportedUserId(e.target.value)}
            placeholder="Target User Email or ID"
            className="w-full rounded-lg border border-[#252a3a] bg-[#12151e] px-3.5 py-2 text-sm text-white"
          />
          <input
            required
            type="text"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="Reason (e.g., spam, abusive behavior)"
            className="w-full rounded-lg border border-[#252a3a] bg-[#12151e] px-3.5 py-2 text-sm text-white"
          />
          <textarea
            rows={3}
            value={details}
            onChange={(e) => setDetails(e.target.value)}
            placeholder="Details (optional)"
            className="w-full rounded-lg border border-[#252a3a] bg-[#12151e] px-3.5 py-2 text-sm text-white"
          />
          <button
            type="submit"
            className="rounded-xl bg-[#e50914] px-5 py-2 text-xs font-bold text-white hover:bg-[#f40612]"
          >
            Submit User Report
          </button>
        </form>

        <div className="space-y-2 pt-2">
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400">
            My Submitted Reports ({myReports.length})
          </h3>
          {myReports.map((r) => (
            <div
              key={r.id}
              className="flex items-center justify-between rounded-xl border border-[#252a3a] bg-[#12151e] p-3 text-xs"
            >
              <div>
                <div className="font-semibold text-white">{r.reason}</div>
                <div className="text-slate-400">Target: {r.reportedUserId}</div>
              </div>
              <span className="rounded-full bg-amber-500/15 px-2.5 py-0.5 font-bold text-amber-300">
                {r.status}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export function ReviewsHubView({
  mode,
  movies,
  reviews,
  currentUser,
  onAddReview,
  onUpdateReview,
  onDeleteReview,
  navigate
}) {
  const [movieId, setMovieId] = useState(movies[0]?.id || '');
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [editingReviewId, setEditingReviewId] = useState(null);
  const [editRating, setEditRating] = useState(5);
  const [editComment, setEditComment] = useState('');

  useEffect(() => {
    if (movies.length > 0 && !movies.some((m) => m.id === movieId)) {
      setMovieId(movies[0].id);
    }
  }, [movies, movieId]);

  const displayedReviews = currentUser
    ? reviews.filter((rev) => rev.userId === currentUser.id)
    : [];

  const handleSubmit = async (e) => {
    e.preventDefault();
    const movie = movies.find((m) => m.id === movieId);
    await onAddReview({
      movieId,
      movieTitle: movie?.title || 'Movie',
      rating,
      comment
    });
    setComment('');
    navigate('my-reviews');
  };

  const canModifyReview = (rev) => {
    if (!currentUser) return false;
    const isStaff = currentUser.role === 'admin' || currentUser.role === 'moderator';
    return isStaff || (rev.userId && rev.userId === currentUser.id);
  };

  if (mode === 'write-review') {
    return (
      <div className="mx-auto max-w-xl rounded-2xl border border-[#252a3a] bg-[#171b26] p-6 space-y-5">
        <h1 className="text-xl font-bold text-white">Write a Review & Rating</h1>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1">Select Movie</label>
            <select
              value={movieId}
              onChange={(e) => setMovieId(e.target.value)}
              className="w-full rounded-lg border border-[#252a3a] bg-[#12151e] px-3 py-2.5 text-sm text-white"
            >
              {movies.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.title}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1">Star Rating</label>
            <div className="flex gap-2">
              {[1, 2, 3, 4, 5].map((num) => (
                <button
                  type="button"
                  key={num}
                  onClick={() => setRating(num)}
                  className={`rounded-lg border px-3.5 py-2 text-sm font-bold ${
                    rating >= num
                      ? 'border-amber-400 bg-amber-500/20 text-amber-400'
                      : 'border-[#252a3a] bg-[#12151e] text-slate-500'
                  }`}
                >
                  ★ {num}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1">Your Review</label>
            <textarea
              required
              rows={4}
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              placeholder="Share your thoughts on the visuals, sound, and story..."
              className="w-full rounded-lg border border-[#252a3a] bg-[#12151e] px-3.5 py-2 text-sm text-white"
            />
          </div>

          <button
            type="submit"
            className="w-full rounded-xl bg-[#e50914] py-3 text-sm font-bold text-white hover:bg-[#f40612]"
          >
            Submit Review
          </button>
        </form>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between border-b border-[#252a3a] pb-4">
        <div>
          <h1 className="text-2xl font-bold text-white">My Reviews</h1>
          <p className="text-xs text-slate-400">Your published cinema ratings and feedback</p>
        </div>
        <button
          onClick={() => navigate('write-review')}
          className="rounded-xl bg-[#e50914] px-4 py-2 text-xs font-bold text-white"
        >
          Write Review
        </button>
      </div>

      {displayedReviews.length === 0 ? (
        <div className="rounded-2xl border border-[#252a3a] bg-[#171b26] p-10 text-center space-y-2">
          <p className="text-sm font-semibold text-white">No reviews yet</p>
          <p className="text-xs text-slate-400">
            {currentUser
              ? 'You have not written any movie reviews yet.'
              : 'Sign in to view and manage your movie reviews.'}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {displayedReviews.map((rev) => {
          const isEditing = editingReviewId === rev.id;
          return (
            <div
              key={rev.id}
              className="rounded-2xl border border-[#252a3a] bg-[#171b26] p-5 space-y-2.5"
            >
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-bold text-white">{rev.movieTitle}</h3>
                {!isEditing && (
                  <span className="text-xs font-bold text-amber-400">{'★'.repeat(rev.rating)}</span>
                )}
              </div>

              {isEditing ? (
                <div className="space-y-2.5">
                  <div className="flex gap-1.5">
                    {[1, 2, 3, 4, 5].map((num) => (
                      <button
                        type="button"
                        key={num}
                        onClick={() => setEditRating(num)}
                        className={`rounded border px-2 py-1 text-xs font-bold ${
                          editRating >= num
                            ? 'border-amber-400 bg-amber-500/20 text-amber-400'
                            : 'border-[#252a3a] bg-[#12151e] text-slate-500'
                        }`}
                      >
                        ★ {num}
                      </button>
                    ))}
                  </div>
                  <textarea
                    rows={3}
                    value={editComment}
                    onChange={(e) => setEditComment(e.target.value)}
                    className="w-full rounded-lg border border-[#252a3a] bg-[#12151e] px-3 py-2 text-xs text-white"
                  />
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={async () => {
                        if (onUpdateReview) {
                          await onUpdateReview(rev.id, {
                            rating: editRating,
                            comment: editComment
                          });
                        }
                        setEditingReviewId(null);
                      }}
                      className="rounded-lg bg-[#e50914] px-3 py-1.5 text-xs font-bold text-white"
                    >
                      Save
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditingReviewId(null)}
                      className="rounded-lg border border-[#252a3a] px-3 py-1.5 text-xs text-slate-300"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              ) : (
                <p className="text-xs text-slate-300">{rev.comment}</p>
              )}

              <div className="flex items-center justify-between pt-1">
                <span className="text-[11px] text-slate-500">
                  Posted on {rev.date} • Status: {rev.status}
                </span>
                {canModifyReview(rev) && !isEditing && (
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        setEditingReviewId(rev.id);
                        setEditRating(rev.rating);
                        setEditComment(rev.comment);
                      }}
                      title="Edit Review"
                      className="rounded border border-[#252a3a] bg-[#12151e] p-1 text-amber-300 hover:border-amber-500/40"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                    {onDeleteReview && (
                      <button
                        type="button"
                        onClick={() => onDeleteReview(rev.id)}
                        title="Delete Review"
                        className="rounded border border-red-500/30 bg-red-500/10 p-1 text-red-400 hover:bg-red-500/20"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                )}
              </div>
            </div>
          );
        })}
        </div>
      )}
    </div>
  );
}

export function CuratedMoviesView({
  mode,
  movies,
  watchlist,
  onToggleWatchlist,
  onSelectMovie,
  onBookMovie
}) {
  const [refreshSeed, setRefreshSeed] = useState(0);

  const list =
    mode === 'watchlist'
      ? movies.filter((m) => watchlist.includes(m.id))
      : (() => {
          const watchlistedGenres = new Set(
            movies.filter((m) => watchlist.includes(m.id)).map((m) => m.genre)
          );
          const sorted = [...movies].sort((a, b) => {
            const aMatch = watchlistedGenres.has(a.genre) ? 1 : 0;
            const bMatch = watchlistedGenres.has(b.genre) ? 1 : 0;
            if (bMatch !== aMatch) return bMatch - aMatch;
            return Number(b.rating || 0) - Number(a.rating || 0);
          });
          if (sorted.length <= 4) return sorted;
          const offset = refreshSeed % sorted.length;
          return [...sorted.slice(offset), ...sorted.slice(0, offset)].slice(0, 4);
        })();

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between border-b border-[#252a3a] pb-4">
        <div className="flex items-center gap-2.5">
          {mode === 'watchlist' ? (
            <Heart className="h-5 w-5 text-[#e50914]" />
          ) : (
            <Sparkles className="h-5 w-5 text-amber-400" />
          )}
          <div>
            <h1 className="text-2xl font-bold text-white">
              {mode === 'watchlist' ? 'Watchlist & Favorites' : 'Recommended For You'}
            </h1>
            <p className="text-xs text-slate-400">
              {mode === 'watchlist'
                ? 'Saved movies ready for your next cinema night'
                : 'Curated based on your IMAX & Sci-Fi viewing preferences'}
            </p>
          </div>
        </div>

        {mode === 'recommendations' && (
          <button
            onClick={() => setRefreshSeed((s) => s + 1)}
            className="rounded-xl border border-[#252a3a] bg-[#171b26] px-4 py-2 text-xs font-bold text-amber-400 hover:border-amber-400"
          >
            Refresh Picks
          </button>
        )}
      </div>

      {list.length === 0 ? (
        <div className="rounded-2xl border border-[#252a3a] bg-[#171b26] p-10 text-center text-xs text-slate-400">
          Your watchlist is currently empty. Click the heart icon on any movie poster to save it here.
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {list.map((m) => (
            <MovieCard
              key={m.id}
              movie={m}
              onSelectMovie={onSelectMovie}
              onBookMovie={onBookMovie}
              isWatchlisted={watchlist.includes(m.id)}
              onToggleWatchlist={onToggleWatchlist}
            />
          ))}
        </div>
      )}
    </div>
  );
}

export function NotificationsView({ notifications, onMarkAllRead }) {
  const hasUnread = notifications.some((n) => n.unread);

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="flex items-center justify-between border-b border-[#252a3a] pb-4">
        <div className="flex items-center gap-2.5">
          <Bell className="h-5 w-5 text-amber-400" />
          <h1 className="text-2xl font-bold text-white">Notifications</h1>
        </div>
        <button
          onClick={onMarkAllRead}
          disabled={!hasUnread}
          className="rounded-xl bg-[#e50914] px-4 py-2 text-xs font-bold text-white hover:bg-[#f40612] disabled:cursor-not-allowed disabled:opacity-40"
        >
          Mark All Read
        </button>
      </div>

      {notifications.length === 0 ? (
        <div className="rounded-2xl border border-[#252a3a] bg-[#171b26] p-12 text-center space-y-2">
          <Bell className="mx-auto h-8 w-8 text-slate-500" />
          <p className="text-sm font-semibold text-white">No notifications</p>
          <p className="text-xs text-slate-400">
            Sign in to receive booking confirmations and cinema announcements.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {notifications.map((n) => (
            <div
              key={n.id}
              className={`rounded-2xl border p-4 transition ${
                n.unread
                  ? 'border-amber-500/40 bg-[#1a1f2e]'
                  : 'border-[#252a3a] bg-[#171b26] opacity-80'
              }`}
            >
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-white">{n.title}</h3>
                <span className="text-[11px] text-slate-500">{n.time}</span>
              </div>
              <p className="mt-1 text-xs text-slate-300">{n.message}</p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
