import React, { useEffect, useState } from 'react';
import Navbar from './components/Navbar';
import {
  HomeView,
  MovieCatalogView,
  MovieDetailsView,
  ShowtimesView,
  ActorProfileView,
  AboutUsView,
  ContactUsView,
  NotFoundView
} from './components/PublicViews';
import { AuthView } from './components/AuthViews';
import {
  SeatSelectionView,
  BookingSummaryView,
  PaymentView,
  BookingConfirmationView
} from './components/BookingFlowViews';
import {
  MyBookingsView,
  CancelBookingView,
  UserProfileView,
  ReviewsHubView,
  CuratedMoviesView,
  NotificationsView
} from './components/CustomerViews';
import AdminWorkspace from './components/AdminViews';
import {
  getToken,
  setToken,
  getWebSocketUrl,
  usersApi,
  moviesApi,
  reviewsApi,
  watchlistApi,
  hallsApi,
  showtimesApi,
  notificationsApi,
  bookingsApi
} from './services/api';

const isAdminRole = (role) => role === 'admin' || role === 'moderator';

const VALID_VIEWS = new Set([
  'home', 'now-showing', 'upcoming', 'search', 'movie-details', 'showtimes',
  'actor-profile', 'about', 'contact', '404', 'login', 'register',
  'forgot-password', 'admin-login', 'seat-selection', 'booking-summary',
  'payment', 'booking-confirmation', 'my-bookings', 'cancel-booking',
  'profile', 'write-review', 'my-reviews', 'watchlist', 'recommendations',
  'notifications', 'admin-dashboard', 'admin-movies', 'admin-movie-form',
  'admin-showtimes', 'admin-halls', 'admin-bookings', 'admin-users',
  'admin-reviews', 'admin-broadcast', 'admin-reports'
]);

function resolveViewFromLocation() {
  const path = window.location.pathname.replace(/^\/+|\/+$/g, '');
  if (!path) return 'home';
  if (path === 'reset-password') return 'forgot-password';
  if (path === 'admin') return 'admin-dashboard';
  return VALID_VIEWS.has(path) ? path : '404';
}

export default function App() {
  const [currentView, setCurrentView] = useState(resolveViewFromLocation);
  const [initialResetToken, setInitialResetToken] = useState(() => {
    const params = new URLSearchParams(window.location.search);
    return params.get('token') || '';
  });
  const [mobileOpen, setMobileOpen] = useState(false);

  /* Domain State (loaded live from MongoDB / backend API) */
  const [movies, setMovies] = useState([]);
  const [loadingMovies, setLoadingMovies] = useState(true);
  const [halls, setHalls] = useState([]);
  const [showtimes, setShowtimes] = useState([]);
  const [bookings, setBookings] = useState([]);
  const [reviews, setReviews] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [users, setUsers] = useState([]);

  /* User & Personalization State */
  const [currentUser, setCurrentUser] = useState(null);
  const [watchlist, setWatchlist] = useState([]);
  const [notifiedMovies, setNotifiedMovies] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem('cinebook_notified_movies') || '[]');
      return Array.isArray(saved) ? saved : [];
    } catch {
      return [];
    }
  });
  const [searchQuery, setSearchQuery] = useState('');

  /* Selection & Booking Flow State */
  const [selectedMovie, setSelectedMovie] = useState(null);
  const [selectedActor, setSelectedActor] = useState('');
  const [bookingDraft, setBookingDraft] = useState(null);
  const [selectedSeats, setSelectedSeats] = useState([]);
  const [seatSubtotal, setSeatSubtotal] = useState(0);
  const [promoCode, setPromoCode] = useState('');
  const [payableTotal, setPayableTotal] = useState(0);
  const [activeTicket, setActiveTicket] = useState(null);
  const [bookingToCancel, setBookingToCancel] = useState(null);
  const [seatSyncVersion, setSeatSyncVersion] = useState(0);
  const [stripeNotice, setStripeNotice] = useState('');

  /* If already signed in as admin/moderator and visiting admin-login, go straight to admin-dashboard */
  useEffect(() => {
    if (currentView === 'admin-login' && isAdminRole(currentUser?.role)) {
      setCurrentView('admin-dashboard');
      window.history.replaceState({ view: 'admin-dashboard' }, '', '/admin-dashboard');
    } else if (
      currentView.startsWith('admin-') &&
      currentView !== 'admin-login' &&
      !getToken()
    ) {
      setCurrentView('admin-login');
    }
  }, [currentView, currentUser]);

  /* Load authenticated user session */
  useEffect(() => {
    const token = getToken();
    if (!token) return;

    let active = true;
    usersApi
      .getMe()
      .then((res) => {
        if (active && res?.user) {
          setCurrentUser(res.user);
        }
      })
      .catch(() => {
        if (active) {
          setToken('');
          setCurrentUser(null);
        }
      });

    return () => {
      active = false;
    };
  }, []);

  /* Handle Stripe Checkout return (?stripe_session_id=... or ?stripe_cancelled=1) */
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const sessionId = params.get('stripe_session_id');
    const cancelled = params.get('stripe_cancelled');

    if (cancelled) {
      window.history.replaceState({}, '', window.location.pathname);
      setStripeNotice('Stripe payment was cancelled. Your seats were not charged.');
      setCurrentView('showtimes');
      return undefined;
    }

    if (!sessionId || !currentUser) return undefined;

    let active = true;
    setStripeNotice('Verifying your Stripe payment...');

    bookingsApi
      .confirmCheckoutSession(sessionId)
      .then((res) => {
        if (!active) return;
        window.history.replaceState({}, '', window.location.pathname);
        if (res?.booking) {
          setBookings((prev) => {
            if (prev.some((b) => b.id === res.booking.id)) return prev;
            return [res.booking, ...prev];
          });
          setActiveTicket(res.booking);
          setBookingDraft(null);
          setSelectedSeats([]);
          setPromoCode('');
          setSeatSyncVersion((v) => v + 1);
          setStripeNotice('');
          notificationsApi
            .list()
            .then((nRes) => {
              if (active && Array.isArray(nRes?.notifications)) {
                setNotifications(nRes.notifications);
              }
            })
            .catch(() => {});
          setCurrentView('booking-confirmation');
        }
      })
      .catch((err) => {
        if (!active) return;
        window.history.replaceState({}, '', window.location.pathname);
        setStripeNotice(err.message || 'Could not verify Stripe payment.');
      });

    return () => {
      active = false;
    };
  }, [currentUser]);

  /* Load movies (local/MongoDB + live TMDB catalog), halls, showtimes from backend */
  useEffect(() => {
    let active = true;

    Promise.allSettled([moviesApi.tmdbCatalog(), moviesApi.list()])
      .then(([tmdbRes, localRes]) => {
        if (!active) return;
        const tmdbMovies =
          tmdbRes.status === 'fulfilled' && Array.isArray(tmdbRes.value?.movies)
            ? tmdbRes.value.movies
            : [];
        const localMovies =
          localRes.status === 'fulfilled' && Array.isArray(localRes.value?.movies)
            ? localRes.value.movies
            : [];

        const seen = new Set();
        const merged = [];
        for (const item of [...tmdbMovies, ...localMovies]) {
          if (!item?.id || seen.has(item.id)) continue;
          seen.add(item.id);
          merged.push(item);
        }

        setMovies(merged);
        setSelectedMovie((prev) => {
          if (merged.length === 0) return null;
          return prev ? merged.find((m) => m.id === prev.id) || merged[0] : merged[0];
        });

        // Refresh showtimes after TMDB catalog ensures default screening slots
        showtimesApi
          .list()
          .then((stRes) => {
            if (active && Array.isArray(stRes?.showtimes)) {
              setShowtimes(stRes.showtimes);
            }
          })
          .catch(() => {});
      })
      .finally(() => {
        if (active) setLoadingMovies(false);
      });

    hallsApi
      .list()
      .then((res) => {
        if (active && Array.isArray(res?.halls)) {
          setHalls(res.halls);
        }
      })
      .catch(() => {});

    return () => {
      active = false;
    };
  }, []);

  /* Subscribe to authenticated live WebSocket events (announcements & seat updates) */
  useEffect(() => {
    const token = getToken();
    if (!currentUser || !token) return undefined;

    let socket;
    try {
      socket = new window.WebSocket(getWebSocketUrl(token));
      socket.onmessage = (evt) => {
        try {
          const msg = JSON.parse(evt.data);
          if ((msg?.event === 'announcement' || msg?.event === 'notification') && msg.payload) {
            setNotifications((prev) => {
              if (prev.some((n) => n.id === msg.payload.id)) return prev;
              return [msg.payload, ...prev];
            });
          } else if (
            msg?.event === 'seat_lock_update' ||
            msg?.event === 'seat_booked' ||
            msg?.event === 'seat_released'
          ) {
            setSeatSyncVersion((v) => v + 1);
          }
        } catch {
          // Ignore malformed WS payloads
        }
      };
      socket.onerror = () => {};
    } catch {
      // Ignore WS initialization errors
    }

    return () => {
      if (socket && socket.readyState <= 1) {
        socket.close();
      }
    };
  }, [currentUser]);

  /* Load reviews from backend (all reviews for staff/admin, approved for public) */
  useEffect(() => {
    let active = true;
    const loader = isAdminRole(currentUser?.role)
      ? reviewsApi.listForModeration()
      : reviewsApi.list();

    loader
      .then((res) => {
        if (active && Array.isArray(res?.reviews)) {
          setReviews(res.reviews);
        }
      })
      .catch(() => {});

    return () => {
      active = false;
    };
  }, [currentUser]);

  /* Load watchlist, bookings, notifications, and admin users when signed in */
  useEffect(() => {
    if (!currentUser) {
      setWatchlist([]);
      setBookings([]);
      setNotifications([]);
      setUsers([]);
      return;
    }

    let active = true;
    watchlistApi
      .get()
      .then((res) => {
        if (active && Array.isArray(res?.movieIds)) {
          setWatchlist(res.movieIds);
        }
      })
      .catch(() => {});

    bookingsApi
      .list()
      .then((res) => {
        if (active && Array.isArray(res?.bookings)) {
          setBookings(res.bookings);
        }
      })
      .catch(() => {});

    notificationsApi
      .list()
      .then((res) => {
        if (active && Array.isArray(res?.notifications)) {
          setNotifications(res.notifications);
        }
      })
      .catch(() => {});

    if (currentUser.role === 'admin') {
      usersApi
        .list()
        .then((res) => {
          if (active && Array.isArray(res?.users)) {
            setUsers(res.users);
          }
        })
        .catch(() => {});
    }

    return () => {
      active = false;
    };
  }, [currentUser]);

  /* Sync browser Back/Forward navigation with currentView */
  useEffect(() => {
    const handlePopState = () => {
      setCurrentView(resolveViewFromLocation());
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  const navigate = (view) => {
    setMobileOpen(false);
    let targetView = view;
    if (view.startsWith('admin-') && view !== 'admin-login' && !isAdminRole(currentUser?.role)) {
      targetView = 'admin-login';
    }
    setCurrentView(targetView);
    const nextPath = targetView === 'home' ? '/' : `/${targetView}`;
    if (window.location.pathname !== nextPath) {
      window.history.pushState({ view: targetView }, '', nextPath);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSuccessAuth = (userObj) => {
    setCurrentUser(userObj);
    navigate(isAdminRole(userObj?.role) ? 'admin-dashboard' : 'home');
  };

  const handleLogout = () => {
    setToken('');
    setCurrentUser(null);
    setWatchlist([]);
    setBookings([]);
    setNotifications([]);
    setUsers([]);
    setBookingDraft(null);
    setSelectedSeats([]);
    setSeatSubtotal(0);
    setPromoCode('');
    setPayableTotal(0);
    setActiveTicket(null);
    setBookingToCancel(null);
    navigate('login');
  };

  const enrichTmdbMovie = async (movie) => {
    if (!movie?.tmdbId) return movie;
    try {
      const res = await moviesApi.importTmdb(movie.tmdbId);
      if (res?.movie) {
        setMovies((prev) => {
          const exists = prev.some((m) => m.id === res.movie.id);
          return exists
            ? prev.map((m) => (m.id === res.movie.id ? res.movie : m))
            : [res.movie, ...prev];
        });
        setSelectedMovie((prev) => (prev?.id === res.movie.id ? res.movie : prev));
        if (Array.isArray(res.showtimes) && res.showtimes.length > 0) {
          setShowtimes((prev) => {
            const existingIds = new Set(prev.map((s) => s.id));
            const added = res.showtimes.filter((s) => !existingIds.has(s.id));
            return added.length > 0 ? [...prev, ...added] : prev;
          });
        }
        return res.movie;
      }
    } catch {
      // Keep base TMDB movie data if details enrichment fails
    }
    return movie;
  };

  const handleSelectMovie = (movie) => {
    setSelectedMovie(movie);
    navigate('movie-details');
    if (movie?.tmdbId) {
      enrichTmdbMovie(movie);
    }
  };

  const handleBookMovie = (movie) => {
    setSelectedMovie(movie);
    navigate('showtimes');
    if (movie?.tmdbId) {
      enrichTmdbMovie(movie);
    }
  };

  const handleSelectActor = (actorName) => {
    setSelectedActor(actorName);
    navigate('actor-profile');
  };

  const handleToggleWatchlist = async (movieId) => {
    setWatchlist((prev) =>
      prev.includes(movieId) ? prev.filter((id) => id !== movieId) : [...prev, movieId]
    );

    if (!currentUser) return;

    try {
      const res = await watchlistApi.toggle(movieId);
      if (Array.isArray(res?.movieIds)) {
        setWatchlist(res.movieIds);
      }
    } catch {
      // Keep optimistic toggle if backend is unavailable
    }
  };

  const handleToggleNotify = (movieId) => {
    setNotifiedMovies((prev) => {
      const next = prev.includes(movieId)
        ? prev.filter((id) => id !== movieId)
        : [...prev, movieId];
      try {
        localStorage.setItem('cinebook_notified_movies', JSON.stringify(next));
      } catch {
        // Ignore storage quota errors
      }
      return next;
    });
  };

  const handleStartSeatSelection = (draft) => {
    setBookingDraft(draft);
    setSelectedSeats([]);
    setSeatSubtotal(0);
    setPromoCode('');
    setPayableTotal(0);
    navigate('seat-selection');
  };

  const handleCompletePayment = async (customerName) => {
    if (!bookingDraft) return;
    if (!currentUser) {
      navigate('login');
      return;
    }

    const payload = {
      movieId: bookingDraft.movie.id,
      hallId: bookingDraft.hall.id,
      cinemaName: bookingDraft.cinema || 'CineBook Downtown IMAX',
      date: bookingDraft.date,
      time: bookingDraft.time,
      seats: selectedSeats,
      promoCode,
      customerName: customerName || currentUser.name
    };

    const res = await bookingsApi.createCheckoutSession(payload);
    if (!res?.url) {
      throw new Error('Could not initialize Stripe Checkout session');
    }

    window.location.href = res.url;
  };

  const handleConfirmCancel = async (bookingId, reason = 'Customer cancellation') => {
    const res = await bookingsApi.cancel(bookingId, reason);
    if (!res?.booking) {
      throw new Error('Could not cancel booking');
    }
    setBookings((prev) => prev.map((b) => (b.id === bookingId ? res.booking : b)));
    setBookingToCancel(null);
    setSeatSyncVersion((v) => v + 1);
    navigate('my-bookings');
  };

  const handleInviteUser = async (payload) => {
    try {
      const res = await usersApi.create(payload);
      if (res?.user) {
        setUsers((prev) => [res.user, ...prev]);
        return { ok: true, user: res.user };
      }
      return { ok: false, error: 'Failed to create user' };
    } catch (err) {
      return { ok: false, error: err.message || 'Failed to create user' };
    }
  };

  const handleAddMovie = async (moviePayload) => {
    const res = await moviesApi.create(moviePayload);
    if (res?.movie) {
      setMovies((prev) => [res.movie, ...prev]);
      setSelectedMovie((prev) => prev || res.movie);
      return res.movie;
    }
    return null;
  };

  const handleUpdateMovie = async (id, moviePayload) => {
    try {
      const res = await moviesApi.update(id, moviePayload);
      if (res?.movie) {
        setMovies((prev) => prev.map((m) => (m.id === id ? res.movie : m)));
        if (selectedMovie?.id === id) setSelectedMovie(res.movie);
        return res.movie;
      }
    } catch {
      // Fallback to local state
    }

    setMovies((prev) => prev.map((m) => (m.id === id ? { ...m, ...moviePayload } : m)));
    if (selectedMovie?.id === id) {
      setSelectedMovie((prev) => (prev ? { ...prev, ...moviePayload } : prev));
    }
    return null;
  };

  const handleDeleteMovie = async (id) => {
    try {
      await moviesApi.remove(id);
    } catch {
      // Fallback to local deletion
    }
    setMovies((prev) => prev.filter((m) => m.id !== id));
    setReviews((prev) => prev.filter((r) => r.movieId !== id));
    setWatchlist((prev) => prev.filter((mId) => mId !== id));
    if (selectedMovie?.id === id) {
      setSelectedMovie(movies.find((m) => m.id !== id) || null);
    }
  };

  const handleAddReview = async ({ movieId, movieTitle, rating, comment }) => {
    if (currentUser) {
      try {
        const res = await reviewsApi.create({ movieId, rating, comment });
        if (res?.review) {
          setReviews((prev) => [res.review, ...prev]);
          return res.review;
        }
      } catch {
        // Fallback to local state
      }
    }

    const item = {
      id: `r-${Date.now()}`,
      movieId,
      movieTitle,
      userId: currentUser?.id || null,
      userName: currentUser?.name || 'Guest Viewer',
      rating,
      comment,
      date: new Date().toISOString().slice(0, 10),
      status: 'Approved'
    };
    setReviews((prev) => [item, ...prev]);
    return item;
  };

  const handleUpdateReview = async (id, payload) => {
    if (currentUser) {
      try {
        const res = await reviewsApi.update(id, payload);
        if (res?.review) {
          setReviews((prev) => prev.map((r) => (r.id === id ? res.review : r)));
          return res.review;
        }
      } catch {
        // Fallback to local state
      }
    }

    setReviews((prev) => prev.map((r) => (r.id === id ? { ...r, ...payload } : r)));
    return null;
  };

  const handleDeleteReview = async (id) => {
    if (currentUser) {
      try {
        await reviewsApi.remove(id);
      } catch {
        // Fallback to local state
      }
    }
    setReviews((prev) => prev.filter((r) => r.id !== id));
  };

  const handleModerateReview = async (id, status, moderatorNote = '') => {
    if (currentUser && isAdminRole(currentUser.role)) {
      try {
        const res = await reviewsApi.moderate(id, { status, moderatorNote });
        if (res?.review) {
          setReviews((prev) => prev.map((r) => (r.id === id ? res.review : r)));
          return res.review;
        }
      } catch {
        // Fallback to local state
      }
    }
    setReviews((prev) => prev.map((r) => (r.id === id ? { ...r, status, moderatorNote } : r)));
    return null;
  };

  const handleAddShowtime = async (movieId, hallId, time, dateId = 'd1') => {
    if (currentUser && isAdminRole(currentUser.role)) {
      try {
        const res = await showtimesApi.create({ movieId, hallId, dateId, times: [time] });
        if (res?.showtime) {
          setShowtimes((prev) => [...prev, res.showtime]);
          return { ok: true };
        }
      } catch (err) {
        return { ok: false, error: err.message };
      }
    }
    setShowtimes((prev) => [
      ...prev,
      { id: `st-${Date.now()}`, movieId, hallId, dateId, times: [time] }
    ]);
    return { ok: true };
  };

  const handleDeleteShowtime = async (id) => {
    if (currentUser && isAdminRole(currentUser.role)) {
      try {
        await showtimesApi.remove(id);
      } catch {
        // Fallback to local removal
      }
    }
    setShowtimes((prev) => prev.filter((st) => st.id !== id));
  };

  const handleSaveHallLayout = async (hallId, payload) => {
    const normalized = Array.isArray(payload) ? { blockedSeats: payload } : payload;
    setHalls((prev) =>
      prev.map((h) => (h.id === hallId ? { ...h, ...normalized } : h))
    );
    if (currentUser && isAdminRole(currentUser.role)) {
      try {
        const res = await hallsApi.update(hallId, normalized);
        if (res?.hall) {
          setHalls((prev) => prev.map((h) => (h.id === hallId ? res.hall : h)));
        }
      } catch {
        // Keep optimistic state if backend is offline
      }
    }
  };

  const handleSendBroadcast = async (title, message) => {
    if (currentUser && isAdminRole(currentUser.role)) {
      try {
        const res = await notificationsApi.create({ title, message, type: 'promo' });
        if (res?.notification) {
          setNotifications((prev) => {
            if (prev.some((n) => n.id === res.notification.id)) return prev;
            return [res.notification, ...prev];
          });
          return;
        }
      } catch {
        // Fallback to local state
      }
    }
    setNotifications((prev) => [
      {
        id: `n-${Date.now()}`,
        title,
        message,
        time: 'Just now',
        unread: true,
        type: 'promo'
      },
      ...prev
    ]);
  };

  const handleMarkAllRead = async () => {
    setNotifications((prev) => prev.map((n) => ({ ...n, unread: false })));
    try {
      await notificationsApi.markAllRead();
    } catch {
      // Keep local update
    }
  };

  const unreadCount = notifications.filter((n) => n.unread).length;

  return (
    <div className="min-h-screen flex flex-col bg-[#090a0f] text-slate-100">
      <Navbar
        currentView={currentView}
        navigate={navigate}
        searchQuery={searchQuery}
        setSearchQuery={setSearchQuery}
        currentUser={currentUser}
        onLogout={handleLogout}
        unreadCount={unreadCount}
        watchlistCount={watchlist.length}
        mobileOpen={mobileOpen}
        setMobileOpen={setMobileOpen}
      />

      {/* Main Content Container */}
      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-8 sm:px-6 lg:px-8">
        {stripeNotice && (
          <div className="mb-6 flex items-center justify-between rounded-xl border border-[#635bff]/40 bg-[#635bff]/15 px-4 py-3 text-xs text-slate-100">
            <span>{stripeNotice}</span>
            <button
              type="button"
              onClick={() => setStripeNotice('')}
              className="ml-4 font-bold text-slate-300 hover:text-white"
            >
              Dismiss
            </button>
          </div>
        )}
        {currentView === 'home' && (
          <HomeView
            movies={movies}
            loading={loadingMovies}
            onSelectMovie={handleSelectMovie}
            onBookMovie={handleBookMovie}
            watchlist={watchlist}
            onToggleWatchlist={handleToggleWatchlist}
            notifiedMovies={notifiedMovies}
            onToggleNotify={handleToggleNotify}
            navigate={navigate}
          />
        )}

        {(currentView === 'now-showing' ||
          currentView === 'upcoming' ||
          currentView === 'search') && (
          <MovieCatalogView
            mode={currentView}
            movies={movies}
            searchQuery={searchQuery}
            setSearchQuery={setSearchQuery}
            onSelectMovie={handleSelectMovie}
            onBookMovie={handleBookMovie}
            watchlist={watchlist}
            onToggleWatchlist={handleToggleWatchlist}
            notifiedMovies={notifiedMovies}
            onToggleNotify={handleToggleNotify}
          />
        )}

        {currentView === 'movie-details' && (
          <MovieDetailsView
            movie={selectedMovie}
            reviews={reviews.filter((r) => r.status === 'Approved')}
            onBookMovie={handleBookMovie}
            onSelectActor={handleSelectActor}
            navigate={navigate}
          />
        )}

        {currentView === 'showtimes' && (
          <ShowtimesView
            movies={movies}
            halls={halls}
            selectedMovie={selectedMovie}
            setSelectedMovie={setSelectedMovie}
            showtimes={showtimes}
            onStartSeatSelection={handleStartSeatSelection}
          />
        )}

        {currentView === 'actor-profile' && (
          <ActorProfileView
            actorName={selectedActor}
            movies={movies}
            onSelectMovie={handleSelectMovie}
            onBookMovie={handleBookMovie}
            watchlist={watchlist}
            onToggleWatchlist={handleToggleWatchlist}
          />
        )}

        {currentView === 'about' && <AboutUsView navigate={navigate} />}
        {currentView === 'contact' && <ContactUsView />}
        {currentView === '404' && <NotFoundView navigate={navigate} />}

        {(currentView === 'login' ||
          currentView === 'register' ||
          currentView === 'forgot-password' ||
          currentView === 'admin-login') && (
          <AuthView
            key={currentView}
            mode={currentView}
            initialResetToken={currentView === 'forgot-password' ? initialResetToken : ''}
            onClearResetToken={() => setInitialResetToken('')}
            onSuccessAuth={handleSuccessAuth}
            navigate={navigate}
          />
        )}

        {currentView === 'seat-selection' && (
          <SeatSelectionView
            bookingDraft={bookingDraft}
            selectedSeats={selectedSeats}
            setSelectedSeats={setSelectedSeats}
            currentUser={currentUser}
            seatSyncVersion={seatSyncVersion}
            onProceedToSummary={(sub) => {
              setSeatSubtotal(sub);
              navigate('booking-summary');
            }}
            navigate={navigate}
          />
        )}

        {currentView === 'booking-summary' && (
          <BookingSummaryView
            bookingDraft={bookingDraft}
            selectedSeats={selectedSeats}
            subtotal={seatSubtotal}
            promoCode={promoCode}
            setPromoCode={setPromoCode}
            onProceedToPayment={(total) => {
              setPayableTotal(total);
              navigate('payment');
            }}
            navigate={navigate}
          />
        )}

        {currentView === 'payment' && (
          <PaymentView
            bookingDraft={bookingDraft}
            selectedSeats={selectedSeats}
            totalAmount={payableTotal}
            currentUser={currentUser}
            onCompletePayment={handleCompletePayment}
            navigate={navigate}
          />
        )}

        {currentView === 'booking-confirmation' && (
          <BookingConfirmationView booking={activeTicket} navigate={navigate} />
        )}

        {currentView === 'my-bookings' && (
          <MyBookingsView
            bookings={bookings}
            onSelectTicket={(ticket) => {
              setActiveTicket(ticket);
              navigate('booking-confirmation');
            }}
            onOpenCancelModal={(booking) => {
              setBookingToCancel(booking);
              navigate('cancel-booking');
            }}
            navigate={navigate}
          />
        )}

        {currentView === 'cancel-booking' && (
          <CancelBookingView
            booking={bookingToCancel}
            onConfirmCancel={handleConfirmCancel}
            navigate={navigate}
          />
        )}

        {currentView === 'profile' && (
          <UserProfileView
            currentUser={currentUser}
            onUpdateUser={setCurrentUser}
            navigate={navigate}
          />
        )}

        {(currentView === 'write-review' || currentView === 'my-reviews') && (
          <ReviewsHubView
            mode={currentView}
            movies={movies}
            reviews={reviews}
            currentUser={currentUser}
            onAddReview={handleAddReview}
            onUpdateReview={handleUpdateReview}
            onDeleteReview={handleDeleteReview}
            navigate={navigate}
          />
        )}

        {(currentView === 'watchlist' || currentView === 'recommendations') && (
          <CuratedMoviesView
            mode={currentView}
            movies={movies}
            watchlist={watchlist}
            onToggleWatchlist={handleToggleWatchlist}
            onSelectMovie={handleSelectMovie}
            onBookMovie={handleBookMovie}
          />
        )}

        {currentView === 'notifications' && (
          <NotificationsView
            notifications={notifications}
            onMarkAllRead={handleMarkAllRead}
          />
        )}

        {currentView.startsWith('admin-') &&
          currentView !== 'admin-login' &&
          isAdminRole(currentUser?.role) && (
            <AdminWorkspace
              activeTab={currentView}
              setActiveTab={setCurrentView}
              movies={movies}
              onAddMovie={handleAddMovie}
              onUpdateMovie={handleUpdateMovie}
              onDeleteMovie={handleDeleteMovie}
              halls={halls}
              onSaveHallLayout={handleSaveHallLayout}
              showtimes={showtimes}
              onAddShowtime={handleAddShowtime}
              onDeleteShowtime={handleDeleteShowtime}
              bookings={bookings}
              users={users}
              onInviteUser={handleInviteUser}
              reviews={reviews}
              onModerateReview={handleModerateReview}
              onDeleteReview={handleDeleteReview}
              onSendBroadcast={handleSendBroadcast}
            />
          )}
      </main>

      {/* Footer with Quick Navigation */}
      <footer className="border-t border-[#252a3a] bg-[#0c0e15] py-8 text-xs text-slate-400">
        <div className="mx-auto flex max-w-7xl flex-col justify-between gap-6 px-4 sm:px-6 lg:flex-row lg:px-8">
          <div>
            <span className="text-sm font-extrabold text-white">
              Cine<span className="text-[#e50914]">Book</span>
            </span>
            <p className="mt-1 max-w-sm text-slate-500">
              Laser projection auditoriums, Dolby Atmos sound, and instant digital ticketing.
            </p>
          </div>

          <div className="flex flex-wrap gap-x-6 gap-y-2">
            <button onClick={() => navigate('home')} className="hover:text-white">
              Home
            </button>
            <button onClick={() => navigate('now-showing')} className="hover:text-white">
              Now Showing
            </button>
            <button onClick={() => navigate('upcoming')} className="hover:text-white">
              Upcoming
            </button>
            <button onClick={() => navigate('showtimes')} className="hover:text-white">
              Showtimes
            </button>
            <button onClick={() => navigate('recommendations')} className="hover:text-white">
              For You
            </button>
            <button onClick={() => navigate('my-reviews')} className="hover:text-white">
              My Reviews
            </button>
            <button onClick={() => navigate('about')} className="hover:text-white">
              About Us
            </button>
            <button onClick={() => navigate('contact')} className="hover:text-white">
              Contact
            </button>
            <button
              onClick={() => navigate(isAdminRole(currentUser?.role) ? 'admin-dashboard' : 'admin-login')}
              className="text-slate-600 transition hover:text-amber-400"
            >
              Staff Portal
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}
