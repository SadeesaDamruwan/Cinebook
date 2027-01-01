import React, { useEffect, useState } from 'react';
import {
  BarChart3,
  Film,
  CalendarClock,
  Armchair,
  Ticket,
  Users,
  MessageSquare,
  Megaphone,
  FileSpreadsheet,
  Plus,
  Download,
  Trash2,
  Pencil,
  CheckCircle2,
  Flag,
  AlertCircle
} from 'lucide-react';
import { HALLS, SHOWTIME_DATES } from '../data/mockData';
import { bookingsApi } from '../services/api';

const EMPTY_MOVIE_FORM = {
  title: '',
  genre: 'Sci-Fi',
  duration: '2h 15m',
  price: '2500.00',
  status: 'now_showing',
  director: 'Christopher Nolan',
  synopsis: 'A high-stakes theatrical spectacle engineered for IMAX Laser.'
};

export default function AdminWorkspace({
  activeTab,
  setActiveTab,
  movies,
  onAddMovie,
  onUpdateMovie,
  onDeleteMovie,
  halls = HALLS,
  onSaveHallLayout,
  showtimes,
  onAddShowtime,
  onDeleteShowtime,
  bookings,
  users,
  onInviteUser,
  reviews,
  onModerateReview,
  onDeleteReview,
  onSendBroadcast
}) {
  const adminNav = [
    { id: 'admin-dashboard', label: 'Dashboard', icon: BarChart3 },
    { id: 'admin-movies', label: 'Manage Movies', icon: Film },
    { id: 'admin-movie-form', label: 'Add Movie', icon: Plus },
    { id: 'admin-showtimes', label: 'Showtimes', icon: CalendarClock },
    { id: 'admin-halls', label: 'Halls & Seats', icon: Armchair },
    { id: 'admin-bookings', label: 'Bookings', icon: Ticket },
    { id: 'admin-users', label: 'Users & Staff', icon: Users },
    { id: 'admin-reviews', label: 'Reviews', icon: MessageSquare },
    { id: 'admin-broadcast', label: 'Announcements', icon: Megaphone },
    { id: 'admin-reports', label: 'Reports', icon: FileSpreadsheet }
  ];

  /* Local states for Admin sub-forms */
  const [editingMovieId, setEditingMovieId] = useState(null);
  const [newMovie, setNewMovie] = useState(EMPTY_MOVIE_FORM);
  const [reviewFilter, setReviewFilter] = useState('All');

  const hallList = halls && halls.length > 0 ? halls : HALLS;
  const [selectedHallId, setSelectedHallId] = useState(hallList[0]?.id || 'h1');
  const currentHall = hallList.find((h) => h.id === selectedHallId) || hallList[0];
  const [blockedSeats, setBlockedSeats] = useState(currentHall?.blockedSeats || ['A1', 'A10']);
  const [hallBasePrice, setHallBasePrice] = useState(String(currentHall?.basePrice ?? 2500));
  const [hallVipPrice, setHallVipPrice] = useState(String(currentHall?.vipPrice ?? 3500));
  const [hallBoxPrice, setHallBoxPrice] = useState(String(currentHall?.boxPrice ?? 6500));
  const [layoutSaved, setLayoutSaved] = useState(false);

  const [inviteName, setInviteName] = useState('');
  const [inviteEmail, setInviteEmail] = useState('');
  const [invitePassword, setInvitePassword] = useState('');
  const [inviteRole, setInviteRole] = useState('moderator');
  const [inviteStatus, setInviteStatus] = useState({ type: '', message: '' });

  const [broadcastTitle, setBroadcastTitle] = useState('');
  const [broadcastMsg, setBroadcastMsg] = useState('');
  const [broadcastSent, setBroadcastSent] = useState(false);

  const [slotMovieId, setSlotMovieId] = useState(movies[0]?.id || '');
  const [slotHallId, setSlotHallId] = useState(hallList[0]?.id || 'h1');
  const [slotDateId, setSlotDateId] = useState(SHOWTIME_DATES[0]?.id || 'd1');
  const [slotTime, setSlotTime] = useState('09:30 PM');
  const [slotError, setSlotError] = useState('');
  const [revenueReport, setRevenueReport] = useState(null);

  useEffect(() => {
    if (movies.length > 0 && !movies.some((m) => m.id === slotMovieId)) {
      setSlotMovieId(movies[0].id);
    }
  }, [movies, slotMovieId]);

  useEffect(() => {
    if (hallList.length > 0 && !hallList.some((h) => h.id === selectedHallId)) {
      setSelectedHallId(hallList[0].id);
      setBlockedSeats(hallList[0].blockedSeats || []);
    }
    if (hallList.length > 0 && !hallList.some((h) => h.id === slotHallId)) {
      setSlotHallId(hallList[0].id);
    }
  }, [hallList, selectedHallId, slotHallId]);

  useEffect(() => {
    if (activeTab !== 'admin-dashboard' && activeTab !== 'admin-reports') return undefined;
    let active = true;
    bookingsApi
      .getRevenueReport()
      .then((res) => {
        if (active && res) setRevenueReport(res);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [activeTab, bookings.length]);

  const handleOpenAddMovie = () => {
    setEditingMovieId(null);
    setNewMovie(EMPTY_MOVIE_FORM);
    setActiveTab('admin-movie-form');
  };

  const handleOpenEditMovie = (movie) => {
    setEditingMovieId(movie.id);
    setNewMovie({
      title: movie.title || '',
      genre: movie.genre || 'Sci-Fi',
      duration: movie.duration || '2h 15m',
      price: String(movie.price ?? '14.50'),
      status: movie.status || 'now_showing',
      director: movie.director || '',
      synopsis: movie.synopsis || ''
    });
    setActiveTab('admin-movie-form');
  };

  const handleHallChange = (nextHallId) => {
    setSelectedHallId(nextHallId);
    const nextHall = hallList.find((h) => h.id === nextHallId);
    setBlockedSeats(nextHall?.blockedSeats || []);
    setHallBasePrice(String(nextHall?.basePrice ?? 2500));
    setHallVipPrice(String(nextHall?.vipPrice ?? 3500));
    setHallBoxPrice(String(nextHall?.boxPrice ?? 6500));
    setLayoutSaved(false);
  };

  const sanitizeCsvCell = (value) => {
    let str = String(value ?? '');
    if (/^[=+\-@\t\r]/.test(str)) {
      str = `'${str}`;
    }
    return `"${str.replace(/"/g, '""')}"`;
  };

  const handleExportBookingsCSV = () => {
    const header = 'BookingID,Movie,Hall,Date,Time,Seats,Total,Status\n';
    const rows = bookings
      .map((b) =>
        [
          sanitizeCsvCell(b.id),
          sanitizeCsvCell(b.movieTitle),
          sanitizeCsvCell(b.hallName),
          sanitizeCsvCell(b.date),
          sanitizeCsvCell(b.time),
          sanitizeCsvCell((b.seats || []).join(' ')),
          sanitizeCsvCell(b.total),
          sanitizeCsvCell(b.status)
        ].join(',')
      )
      .join('\n');
    const blob = new Blob([header + rows], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'cinebook-bookings-report.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  const filteredReviews =
    reviewFilter === 'All'
      ? reviews
      : reviews.filter((r) => r.status === reviewFilter);

  const activeBookings = bookings.filter((b) => b.status !== 'Cancelled');
  const totalRevenue = activeBookings.reduce((sum, b) => sum + (Number(b.total) || 0), 0);
  const totalTickets = activeBookings.reduce((sum, b) => sum + (b.seats?.length || 0), 0);
  const totalCapacity = hallList.reduce((sum, h) => sum + (h.rows?.length || 0) * (h.cols || 0), 0);
  const occupancyPct = totalCapacity > 0 ? Math.min(100, (totalTickets / totalCapacity) * 100) : 0;

  return (
    <div className="space-y-6">
      {/* Admin Sub-Navigation Bar */}
      <div className="flex items-center gap-2 overflow-x-auto rounded-2xl border border-[#252a3a] bg-[#12151e] p-2">
        {adminNav.map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              onClick={() => {
                if (item.id === 'admin-movie-form') {
                  handleOpenAddMovie();
                } else {
                  setActiveTab(item.id);
                }
              }}
              className={`inline-flex shrink-0 items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
                active
                  ? 'bg-[#e50914] text-white shadow-md shadow-red-600/25'
                  : 'text-slate-400 hover:bg-white/5 hover:text-white'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              {item.label}
            </button>
          );
        })}
      </div>

      {/* 27 • ADMIN DASHBOARD & 36 • REPORTS / ANALYTICS */}
      {(activeTab === 'admin-dashboard' || activeTab === 'admin-reports') && (
        <div className="space-y-6">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-2xl font-bold text-white">
                {activeTab === 'admin-reports' ? 'Reports & Analytics' : 'Admin Dashboard'}
              </h1>
              <p className="text-xs text-slate-400">Real-time box office revenue and hall occupancy</p>
            </div>
            <button
              onClick={handleExportBookingsCSV}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#e50914] px-4 py-2 text-xs font-bold text-white hover:bg-[#f40612]"
            >
              <Download className="h-4 w-4" /> Export Report
            </button>
          </div>

          {/* KPI Cards */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-2xl border border-[#252a3a] bg-[#171b26] p-5">
              <span className="text-xs text-slate-400">Net Box Office</span>
              <div className="mt-1 text-2xl font-extrabold text-white">
                LKR {totalRevenue.toLocaleString('en-LK', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              </div>
              <span className="text-[11px] text-slate-400">
                {activeBookings.length} active bookings
              </span>
            </div>
            <div className="rounded-2xl border border-[#252a3a] bg-[#171b26] p-5">
              <span className="text-xs text-slate-400">Tickets Sold</span>
              <div className="mt-1 text-2xl font-extrabold text-white">{totalTickets}</div>
              <span className="text-[11px] text-slate-400">
                {bookings.length - activeBookings.length} cancelled bookings
              </span>
            </div>
            <div className="rounded-2xl border border-[#252a3a] bg-[#171b26] p-5">
              <span className="text-xs text-slate-400">Seat Utilization</span>
              <div className="mt-1 text-2xl font-extrabold text-amber-400">
                {occupancyPct.toFixed(1)}%
              </div>
              <span className="text-[11px] text-slate-400">
                {totalCapacity} total seats across halls
              </span>
            </div>
            <div className="rounded-2xl border border-[#252a3a] bg-[#171b26] p-5">
              <span className="text-xs text-slate-400">Active Titles</span>
              <div className="mt-1 text-2xl font-extrabold text-white">{movies.length}</div>
              <span className="text-[11px] text-slate-400">Across {hallList.length} screens</span>
            </div>
          </div>

          {/* Live Revenue by Movie Chart + Hall Breakdown */}
          {(() => {
            const movieRows =
              revenueReport?.byMovie && revenueReport.byMovie.length > 0
                ? revenueReport.byMovie.slice(0, 7)
                : Object.values(
                    activeBookings.reduce((acc, b) => {
                      const key = b.movieTitle || b.movieId || 'Unknown';
                      if (!acc[key]) acc[key] = { movieTitle: key, revenue: 0, tickets: 0 };
                      acc[key].revenue += Number(b.total) || 0;
                      acc[key].tickets += b.seats?.length || 0;
                      return acc;
                    }, {})
                  )
                    .sort((a, b) => b.revenue - a.revenue)
                    .slice(0, 7);

            const maxRev = Math.max(1, ...movieRows.map((r) => Number(r.revenue) || 0));

            const hallTotals = activeBookings.reduce((acc, b) => {
              const name = b.hallName || 'Standard Hall';
              acc[name] = (acc[name] || 0) + (Number(b.total) || 0);
              return acc;
            }, {});
            const hallBreakdown = Object.entries(hallTotals)
              .map(([label, rev]) => ({
                label,
                rev,
                pct: totalRevenue > 0 ? Math.round((rev / totalRevenue) * 100) : 0
              }))
              .sort((a, b) => b.rev - a.rev);
            const barColors = ['bg-[#e50914]', 'bg-amber-500', 'bg-emerald-500', 'bg-sky-500'];

            return (
              <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
                <div className="rounded-2xl border border-[#252a3a] bg-[#171b26] p-6 lg:col-span-8">
                  <h3 className="text-sm font-bold text-white mb-6">
                    Box Office Revenue by Movie (Live)
                  </h3>
                  {movieRows.length === 0 ? (
                    <div className="flex h-52 items-center justify-center text-xs text-slate-400">
                      No active bookings yet. Revenue bars will appear as tickets are booked.
                    </div>
                  ) : (
                    <div className="flex h-52 items-end justify-around gap-3 border-b border-[#252a3a] pb-3 px-2">
                      {movieRows.map((row, idx) => {
                        const pct = Math.max(12, Math.round((Number(row.revenue) / maxRev) * 100));
                        return (
                          <div
                            key={row.movieTitle}
                            className="flex flex-1 flex-col items-center gap-2 h-full justify-end min-w-0"
                            title={`${row.movieTitle}: LKR ${Number(row.revenue).toLocaleString('en-LK', { minimumFractionDigits: 2 })} (${row.tickets} tickets)`}
                          >
                            <span className="text-[10px] font-bold text-slate-300">
                              {row.tickets}t
                            </span>
                            <div
                              style={{ height: `${pct}%` }}
                              className={`w-full max-w-[44px] rounded-t-lg ${
                                idx % 2 === 0 ? 'bg-[#e50914]' : 'bg-amber-500'
                              } transition-all duration-500`}
                            />
                            <span className="w-full truncate text-center text-[11px] font-semibold text-slate-400">
                              {row.movieTitle}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                <div className="rounded-2xl border border-[#252a3a] bg-[#171b26] p-6 space-y-4 lg:col-span-4">
                  <h3 className="text-sm font-bold text-white">Revenue by Hall (Live)</h3>
                  {hallBreakdown.length === 0 ? (
                    <p className="text-xs text-slate-400">No hall revenue recorded yet.</p>
                  ) : (
                    hallBreakdown.map((item, idx) => (
                      <div key={item.label} className="space-y-1.5">
                        <div className="flex justify-between gap-2 text-xs">
                          <span className="truncate text-slate-300">{item.label}</span>
                          <span className="shrink-0 font-bold text-white">{item.pct}%</span>
                        </div>
                        <div className="h-2 rounded-full bg-[#12151e]">
                          <div
                            style={{ width: `${item.pct}%` }}
                            className={`h-2 rounded-full ${barColors[idx % barColors.length]}`}
                          />
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            );
          })()}
        </div>
      )}

      {/* 28 • MANAGE MOVIES */}
      {activeTab === 'admin-movies' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h1 className="text-2xl font-bold text-white">Manage Movies ({movies.length})</h1>
            <button
              onClick={handleOpenAddMovie}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#e50914] px-4 py-2 text-xs font-bold text-white"
            >
              <Plus className="h-4 w-4" /> Add Movie
            </button>
          </div>
          <div className="space-y-2.5">
            {movies.map((m) => (
              <div
                key={m.id}
                className="flex items-center justify-between gap-3 rounded-xl border border-[#252a3a] bg-[#171b26] p-4"
              >
                <div>
                  <h3 className="text-sm font-bold text-white">{m.title}</h3>
                  <p className="text-xs text-slate-400">
                    {m.genre} • {m.duration} • LKR {Number(m.price || 0).toLocaleString('en-LK', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} •{' '}
                    <span className="uppercase text-emerald-400">{m.status.replace('_', ' ')}</span>
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => handleOpenEditMovie(m)}
                    title="Edit Movie"
                    className="rounded-lg border border-amber-500/30 bg-amber-500/10 p-2 text-amber-300 hover:bg-amber-500/20"
                  >
                    <Pencil className="h-4 w-4" />
                  </button>
                  <button
                    onClick={() => onDeleteMovie(m.id)}
                    title="Delete Movie"
                    className="rounded-lg border border-red-500/30 bg-red-500/10 p-2 text-red-400 hover:bg-red-500/20"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 29 • ADD / EDIT MOVIE FORM */}
      {activeTab === 'admin-movie-form' && (
        <div className="mx-auto max-w-2xl rounded-2xl border border-[#252a3a] bg-[#171b26] p-6 space-y-5">
          <div className="flex items-center justify-between">
            <h1 className="text-xl font-bold text-white">
              {editingMovieId ? 'Edit Movie Details' : 'Add New Movie to Catalog'}
            </h1>
            {editingMovieId && (
              <button
                type="button"
                onClick={handleOpenAddMovie}
                className="text-xs font-semibold text-amber-400 hover:underline"
              >
                Switch to Add New
              </button>
            )}
          </div>
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              const payload = {
                ...newMovie,
                price: parseFloat(newMovie.price) || 2500.0
              };
              if (editingMovieId && onUpdateMovie) {
                await onUpdateMovie(editingMovieId, payload);
              } else {
                await onAddMovie(payload);
              }
              setEditingMovieId(null);
              setNewMovie(EMPTY_MOVIE_FORM);
              setActiveTab('admin-movies');
            }}
            className="space-y-4"
          >
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1">Movie Title</label>
              <input
                required
                type="text"
                value={newMovie.title}
                onChange={(e) => setNewMovie({ ...newMovie, title: e.target.value })}
                placeholder="e.g., Interstellar Odyssey"
                className="w-full rounded-lg border border-[#252a3a] bg-[#12151e] px-3.5 py-2 text-sm text-white"
              />
            </div>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-4">
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">Genre</label>
                <select
                  value={newMovie.genre}
                  onChange={(e) => setNewMovie({ ...newMovie, genre: e.target.value })}
                  className="w-full rounded-lg border border-[#252a3a] bg-[#12151e] px-3 py-2 text-sm text-white"
                >
                  <option>Sci-Fi</option>
                  <option>Action</option>
                  <option>Drama</option>
                  <option>Thriller</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">Duration</label>
                <input
                  required
                  type="text"
                  value={newMovie.duration}
                  onChange={(e) => setNewMovie({ ...newMovie, duration: e.target.value })}
                  className="w-full rounded-lg border border-[#252a3a] bg-[#12151e] px-3 py-2 text-sm text-white"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">Ticket (LKR)</label>
                <input
                  required
                  type="number"
                  min="1"
                  step="0.50"
                  value={newMovie.price}
                  onChange={(e) => setNewMovie({ ...newMovie, price: e.target.value })}
                  className="w-full rounded-lg border border-[#252a3a] bg-[#12151e] px-3 py-2 text-sm text-white"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">Status</label>
                <select
                  value={newMovie.status}
                  onChange={(e) => setNewMovie({ ...newMovie, status: e.target.value })}
                  className="w-full rounded-lg border border-[#252a3a] bg-[#12151e] px-3 py-2 text-sm text-white"
                >
                  <option value="now_showing">Now Showing</option>
                  <option value="upcoming">Upcoming</option>
                </select>
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1">Director</label>
              <input
                type="text"
                value={newMovie.director}
                onChange={(e) => setNewMovie({ ...newMovie, director: e.target.value })}
                className="w-full rounded-lg border border-[#252a3a] bg-[#12151e] px-3.5 py-2 text-sm text-white"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1">Synopsis</label>
              <textarea
                rows={3}
                value={newMovie.synopsis}
                onChange={(e) => setNewMovie({ ...newMovie, synopsis: e.target.value })}
                className="w-full rounded-lg border border-[#252a3a] bg-[#12151e] px-3.5 py-2 text-sm text-white"
              />
            </div>
            <div className="flex gap-3">
              <button
                type="submit"
                className="rounded-xl bg-[#e50914] px-6 py-2.5 text-sm font-bold text-white"
              >
                {editingMovieId ? 'Update Movie' : 'Save Movie'}
              </button>
              {editingMovieId && (
                <button
                  type="button"
                  onClick={() => {
                    setEditingMovieId(null);
                    setNewMovie(EMPTY_MOVIE_FORM);
                    setActiveTab('admin-movies');
                  }}
                  className="rounded-xl border border-[#252a3a] bg-[#12151e] px-5 py-2.5 text-sm font-semibold text-slate-300"
                >
                  Cancel
                </button>
              )}
            </div>
          </form>
        </div>
      )}

      {/* 30 • MANAGE SHOWTIMES (with clash detection feedback) */}
      {activeTab === 'admin-showtimes' && (
        <div className="space-y-6">
          <div className="rounded-2xl border border-[#252a3a] bg-[#171b26] p-5 space-y-4">
            <h2 className="text-base font-bold text-white">Assign New Showtime Slot</h2>
            {slotError && (
              <div className="flex items-start gap-2 rounded-lg border border-red-500/40 bg-red-500/10 p-3 text-xs text-red-300">
                <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                <span>{slotError}</span>
              </div>
            )}
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                setSlotError('');
                const result = await onAddShowtime(slotMovieId, slotHallId, slotTime, slotDateId);
                if (result && result.ok === false) {
                  setSlotError(result.error || 'Could not assign showtime slot');
                }
              }}
              className="flex flex-wrap items-end gap-3"
            >
              <div>
                <label className="block text-xs text-slate-400 mb-1">Movie</label>
                <select
                  value={slotMovieId}
                  onChange={(e) => setSlotMovieId(e.target.value)}
                  className="rounded-lg border border-[#252a3a] bg-[#12151e] px-3 py-2 text-xs text-white"
                >
                  {movies.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.title}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs text-slate-400 mb-1">Hall</label>
                <select
                  value={slotHallId}
                  onChange={(e) => setSlotHallId(e.target.value)}
                  className="rounded-lg border border-[#252a3a] bg-[#12151e] px-3 py-2 text-xs text-white"
                >
                  {hallList.map((h) => (
                    <option key={h.id} value={h.id}>
                      {h.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs text-slate-400 mb-1">Date</label>
                <select
                  value={slotDateId}
                  onChange={(e) => setSlotDateId(e.target.value)}
                  className="rounded-lg border border-[#252a3a] bg-[#12151e] px-3 py-2 text-xs text-white"
                >
                  {SHOWTIME_DATES.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.label} ({d.sub})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs text-slate-400 mb-1">Time</label>
                <input
                  type="text"
                  value={slotTime}
                  onChange={(e) => setSlotTime(e.target.value)}
                  className="rounded-lg border border-[#252a3a] bg-[#12151e] px-3 py-2 text-xs text-white"
                />
              </div>
              <button
                type="submit"
                className="rounded-lg bg-[#e50914] px-4 py-2 text-xs font-bold text-white"
              >
                + Assign Slot
              </button>
            </form>
          </div>

          <div className="space-y-2.5">
            {showtimes.map((st) => {
              const mv = movies.find((m) => m.id === st.movieId);
              const hl = hallList.find((h) => h.id === st.hallId);
              return (
                <div
                  key={st.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#252a3a] bg-[#171b26] p-4 text-xs"
                >
                  <div>
                    <span className="font-bold text-white text-sm">{mv?.title || st.movieId}</span>
                    <span className="ml-2 text-slate-400">({hl?.name || st.hallId})</span>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {st.times.map((t) => (
                      <span
                        key={t}
                        className="rounded bg-[#12151e] px-2.5 py-1 font-semibold text-amber-400"
                      >
                        {t}
                      </span>
                    ))}
                    {onDeleteShowtime && (
                      <button
                        type="button"
                        onClick={() => onDeleteShowtime(st.id)}
                        title="Delete Showtime"
                        className="ml-1 rounded-lg border border-red-500/30 bg-red-500/10 p-1.5 text-red-400 hover:bg-red-500/20"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* 31 • MANAGE HALLS / SEAT LAYOUT */}
      {activeTab === 'admin-halls' && (
        <div className="rounded-2xl border border-[#252a3a] bg-[#171b26] p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h1 className="text-xl font-bold text-white">Manage Halls & Seat Layout</h1>
              <p className="text-xs text-slate-400">
                Click any seat to toggle maintenance / blocked status
              </p>
            </div>
            <div className="flex items-center gap-3">
              <select
                value={selectedHallId}
                onChange={(e) => handleHallChange(e.target.value)}
                className="rounded-lg border border-[#252a3a] bg-[#12151e] px-3 py-2 text-xs text-white"
              >
                {hallList.map((h) => (
                  <option key={h.id} value={h.id}>
                    {h.name}
                  </option>
                ))}
              </select>
              <button
                onClick={async () => {
                  if (onSaveHallLayout) {
                    await onSaveHallLayout(selectedHallId, {
                      blockedSeats,
                      basePrice: Number(hallBasePrice) || currentHall?.basePrice || 2500,
                      vipPrice: Number(hallVipPrice) || currentHall?.vipPrice || 3500,
                      boxPrice: Number(hallBoxPrice) || currentHall?.boxPrice || 6500
                    });
                  }
                  setLayoutSaved(true);
                  setTimeout(() => setLayoutSaved(false), 2000);
                }}
                className="rounded-lg bg-[#e50914] px-4 py-2 text-xs font-bold text-white"
              >
                {layoutSaved ? 'Saved ✓' : 'Save Pricing & Layout'}
              </button>
            </div>
          </div>

          {/* Separate Tier Pricing Editor (LKR) */}
          <div className="grid grid-cols-1 gap-3 rounded-xl border border-[#252a3a] bg-[#12151e] p-4 sm:grid-cols-3">
            <div>
              <label className="block text-[11px] font-semibold text-slate-400 mb-1">
                Standard Seat (LKR)
              </label>
              <input
                type="number"
                min="100"
                step="50"
                value={hallBasePrice}
                onChange={(e) => setHallBasePrice(e.target.value)}
                className="w-full rounded-lg border border-[#252a3a] bg-[#171b26] px-3 py-1.5 text-xs font-bold text-white"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-amber-300 mb-1">
                VIP Seat (LKR)
              </label>
              <input
                type="number"
                min="100"
                step="50"
                value={hallVipPrice}
                onChange={(e) => setHallVipPrice(e.target.value)}
                className="w-full rounded-lg border border-amber-500/30 bg-[#171b26] px-3 py-1.5 text-xs font-bold text-amber-300"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-rose-300 mb-1">
                Couple Box (LKR)
              </label>
              <input
                type="number"
                min="100"
                step="50"
                value={hallBoxPrice}
                onChange={(e) => setHallBoxPrice(e.target.value)}
                className="w-full rounded-lg border border-rose-500/30 bg-[#171b26] px-3 py-1.5 text-xs font-bold text-rose-300"
              />
            </div>
          </div>

          {currentHall && (
            <div className="space-y-2 pt-2">
              {currentHall.rows.map((r) => (
                <div key={r} className="flex justify-center gap-1.5">
                  {Array.from({ length: currentHall.cols }, (_, i) => {
                    const id = `${r}${i + 1}`;
                    const blocked = blockedSeats.includes(id);
                    return (
                      <button
                        key={id}
                        onClick={() =>
                          setBlockedSeats((prev) =>
                            prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
                          )
                        }
                        className={`h-8 w-8 rounded text-[11px] font-bold ${
                          blocked
                            ? 'bg-red-600/30 text-red-300 border border-red-500'
                            : 'bg-[#12151e] text-slate-300 border border-[#252a3a]'
                        }`}
                      >
                        {id}
                      </button>
                    );
                  })}
                </div>
              ))}

              {/* Couple Boxes Maintenance Toggle */}
              {Array.isArray(currentHall.coupleBoxes) && currentHall.coupleBoxes.length > 0 && (
                <div className="pt-3 flex flex-wrap justify-center gap-2">
                  {currentHall.coupleBoxes.map((boxId) => {
                    const blocked = blockedSeats.includes(boxId);
                    return (
                      <button
                        key={boxId}
                        onClick={() =>
                          setBlockedSeats((prev) =>
                            prev.includes(boxId) ? prev.filter((x) => x !== boxId) : [...prev, boxId]
                          )
                        }
                        className={`h-9 min-w-[78px] rounded-lg px-2.5 text-[11px] font-bold ${
                          blocked
                            ? 'bg-red-600/30 text-red-300 border border-red-500'
                            : 'bg-rose-500/15 text-rose-300 border border-rose-500/40'
                        }`}
                      >
                        ♥ {boxId}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* 32 • MANAGE BOOKINGS */}
      {activeTab === 'admin-bookings' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h1 className="text-2xl font-bold text-white">All Box-Office Bookings</h1>
            <button
              onClick={handleExportBookingsCSV}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#e50914] px-4 py-2 text-xs font-bold text-white"
            >
              <Download className="h-4 w-4" /> Export CSV
            </button>
          </div>
          <div className="overflow-x-auto rounded-2xl border border-[#252a3a] bg-[#171b26]">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[#252a3a] bg-[#12151e] text-slate-400">
                <tr>
                  <th className="p-3.5">ID</th>
                  <th className="p-3.5">Customer</th>
                  <th className="p-3.5">Movie</th>
                  <th className="p-3.5">Seats</th>
                  <th className="p-3.5">Total</th>
                  <th className="p-3.5">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#252a3a]">
                {bookings.map((b) => (
                  <tr key={b.id}>
                    <td className="p-3.5 font-mono font-bold text-amber-400">{b.id}</td>
                    <td className="p-3.5 text-white">{b.customerName || 'Guest'}</td>
                    <td className="p-3.5 text-slate-300">{b.movieTitle}</td>
                    <td className="p-3.5 text-slate-300">{b.seats.join(', ')}</td>
                    <td className="p-3.5 font-bold text-white">LKR {Number(b.total || 0).toLocaleString('en-LK', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                    <td className="p-3.5">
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
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 33 • MANAGE USERS */}
      {activeTab === 'admin-users' && (
        <div className="space-y-5">
          {inviteStatus.message && (
            <div
              className={`rounded-lg border p-3 text-xs ${
                inviteStatus.type === 'error'
                  ? 'border-red-500/40 bg-red-500/10 text-red-300'
                  : 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300'
              }`}
            >
              {inviteStatus.message}
            </div>
          )}
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              setInviteStatus({ type: '', message: '' });
              if (!inviteName || !inviteEmail || invitePassword.length < 8) {
                setInviteStatus({
                  type: 'error',
                  message: 'Name, email, and a password of at least 8 characters are required.'
                });
                return;
              }
              const res = await onInviteUser({
                name: inviteName,
                email: inviteEmail,
                password: invitePassword,
                role: inviteRole
              });
              if (res?.ok) {
                setInviteName('');
                setInviteEmail('');
                setInvitePassword('');
                setInviteStatus({ type: 'success', message: `Created ${inviteRole} account successfully.` });
              } else {
                setInviteStatus({ type: 'error', message: res?.error || 'Could not create user.' });
              }
            }}
            className="flex flex-wrap items-end gap-3 rounded-2xl border border-[#252a3a] bg-[#171b26] p-4"
          >
            <div>
              <label className="block text-xs text-slate-400 mb-1">Name</label>
              <input
                required
                type="text"
                value={inviteName}
                onChange={(e) => setInviteName(e.target.value)}
                placeholder="Staff or Member Name"
                className="rounded-lg border border-[#252a3a] bg-[#12151e] px-3 py-2 text-xs text-white"
              />
            </div>
            <div>
              <label className="block text-xs text-slate-400 mb-1">Email</label>
              <input
                required
                type="email"
                value={inviteEmail}
                onChange={(e) => setInviteEmail(e.target.value)}
                placeholder="user@cinebook.io"
                className="rounded-lg border border-[#252a3a] bg-[#12151e] px-3 py-2 text-xs text-white"
              />
            </div>
            <div>
              <label className="block text-xs text-slate-400 mb-1">Temp Password</label>
              <input
                required
                minLength={8}
                type="password"
                value={invitePassword}
                onChange={(e) => setInvitePassword(e.target.value)}
                placeholder="Min 8 characters"
                className="rounded-lg border border-[#252a3a] bg-[#12151e] px-3 py-2 text-xs text-white"
              />
            </div>
            <div>
              <label className="block text-xs text-slate-400 mb-1">Role</label>
              <select
                value={inviteRole}
                onChange={(e) => setInviteRole(e.target.value)}
                className="rounded-lg border border-[#252a3a] bg-[#12151e] px-3 py-2 text-xs text-white"
              >
                <option value="customer">Customer</option>
                <option value="moderator">Moderator</option>
                <option value="admin">Admin</option>
              </select>
            </div>
            <button
              type="submit"
              className="rounded-lg bg-[#e50914] px-4 py-2 text-xs font-bold text-white"
            >
              + Create User
            </button>
          </form>

          <div className="space-y-2.5">
            {users.map((u) => {
              const statusLabel =
                u.isActive !== undefined
                  ? u.isActive
                    ? 'Active'
                    : 'Suspended'
                  : u.status || 'Active';
              const isActiveUser = statusLabel === 'Active';
              return (
                <div
                  key={u.id}
                  className="flex items-center justify-between rounded-xl border border-[#252a3a] bg-[#171b26] p-4 text-xs"
                >
                  <div>
                    <div className="font-bold text-white text-sm">{u.name}</div>
                    <div className="text-slate-400">
                      {u.email} • Role: <span className="text-amber-400">{u.role}</span>
                    </div>
                  </div>
                  <span
                    className={`rounded-full px-3 py-1 font-bold ${
                      isActiveUser
                        ? 'bg-emerald-500/15 text-emerald-400'
                        : 'bg-red-500/15 text-red-400'
                    }`}
                  >
                    {statusLabel}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* 34 • MANAGE REVIEWS / MODERATION */}
      {activeTab === 'admin-reviews' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h1 className="text-2xl font-bold text-white">
              Moderate Audience Reviews ({filteredReviews.length})
            </h1>
            <div className="flex flex-wrap gap-2">
              {['All', 'Approved', 'Flagged', 'Hidden', 'Pending'].map((status) => (
                <button
                  key={status}
                  onClick={() => setReviewFilter(status)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                    reviewFilter === status
                      ? 'bg-[#e50914] text-white'
                      : 'border border-[#252a3a] bg-[#12151e] text-slate-300 hover:border-slate-600'
                  }`}
                >
                  {status}
                </button>
              ))}
            </div>
          </div>

          {filteredReviews.length === 0 ? (
            <div className="rounded-xl border border-[#252a3a] bg-[#171b26] p-8 text-center text-xs text-slate-400">
              No reviews match the &ldquo;{reviewFilter}&rdquo; filter.
            </div>
          ) : (
            filteredReviews.map((r) => (
              <div
                key={r.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#252a3a] bg-[#171b26] p-4 text-xs"
              >
                <div className="space-y-1">
                  <div className="font-bold text-white">
                    {r.movieTitle} — <span className="text-amber-400">{'★'.repeat(r.rating)}</span>
                  </div>
                  <p className="text-slate-300">
                    &ldquo;{r.comment}&rdquo; —{' '}
                    <span className="text-slate-500">{r.userName}</span>
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={`rounded px-2.5 py-1 font-semibold ${
                      r.status === 'Approved'
                        ? 'bg-emerald-500/15 text-emerald-300'
                        : r.status === 'Flagged'
                        ? 'bg-amber-500/15 text-amber-300'
                        : r.status === 'Hidden'
                        ? 'bg-red-500/15 text-red-300'
                        : 'bg-[#12151e] text-slate-300'
                    }`}
                  >
                    {r.status}
                  </span>
                  <button
                    onClick={() => onModerateReview(r.id, 'Approved')}
                    className="rounded-lg bg-emerald-600/20 px-3 py-1.5 font-bold text-emerald-300 hover:bg-emerald-600/30"
                  >
                    Approve
                  </button>
                  <button
                    onClick={() => onModerateReview(r.id, 'Flagged')}
                    className="inline-flex items-center gap-1 rounded-lg bg-amber-600/20 px-3 py-1.5 font-bold text-amber-300 hover:bg-amber-600/30"
                  >
                    <Flag className="h-3 w-3" /> Flag
                  </button>
                  <button
                    onClick={() => onModerateReview(r.id, 'Hidden')}
                    className="rounded-lg bg-slate-600/30 px-3 py-1.5 font-bold text-slate-200 hover:bg-slate-600/50"
                  >
                    Hide
                  </button>
                  {onDeleteReview && (
                    <button
                      onClick={() => onDeleteReview(r.id)}
                      title="Delete Review"
                      className="rounded-lg bg-red-600/20 p-1.5 text-red-300 hover:bg-red-600/30"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* 35 • SEND NOTIFICATION / ANNOUNCEMENT */}
      {activeTab === 'admin-broadcast' && (
        <div className="mx-auto max-w-xl rounded-2xl border border-[#252a3a] bg-[#171b26] p-6 space-y-4">
          <h1 className="text-xl font-bold text-white">Send Push Announcement</h1>
          {broadcastSent && (
            <div className="flex items-center gap-2 rounded-lg bg-emerald-500/15 p-3 text-xs text-emerald-300">
              <CheckCircle2 className="h-4 w-4" /> Announcement broadcasted live via WebSocket!
            </div>
          )}
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              await onSendBroadcast(broadcastTitle, broadcastMsg);
              setBroadcastTitle('');
              setBroadcastMsg('');
              setBroadcastSent(true);
            }}
            className="space-y-4"
          >
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1">
                Announcement Title
              </label>
              <input
                required
                type="text"
                value={broadcastTitle}
                onChange={(e) => {
                  setBroadcastTitle(e.target.value);
                  if (broadcastSent) setBroadcastSent(false);
                }}
                placeholder="Midnight Premiere Doors Open Early!"
                className="w-full rounded-lg border border-[#252a3a] bg-[#12151e] px-3.5 py-2 text-sm text-white"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1">Message</label>
              <textarea
                required
                rows={3}
                value={broadcastMsg}
                onChange={(e) => {
                  setBroadcastMsg(e.target.value);
                  if (broadcastSent) setBroadcastSent(false);
                }}
                placeholder="Complimentary popcorn upgrade for all IMAX 3D pass holders tonight."
                className="w-full rounded-lg border border-[#252a3a] bg-[#12151e] px-3.5 py-2 text-sm text-white"
              />
            </div>
            <button
              type="submit"
              className="rounded-xl bg-[#e50914] px-6 py-2.5 text-sm font-bold text-white"
            >
              Send Live Broadcast
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
