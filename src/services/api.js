const API_BASE = import.meta.env.VITE_API_URL || "http://localhost:5001/api";

const TOKEN_KEY = "cinebook_token";

export function getToken() {
  return localStorage.getItem(TOKEN_KEY) || "";
}

export function setToken(token) {
  if (!token) {
    localStorage.removeItem(TOKEN_KEY);
  } else {
    localStorage.setItem(TOKEN_KEY, token);
  }
}

export function getWebSocketUrl(token = getToken()) {
  let wsUrl;
  if (import.meta.env.VITE_WS_URL) {
    wsUrl = import.meta.env.VITE_WS_URL;
  } else if (/^https?:\/\//i.test(API_BASE)) {
    const base = API_BASE.replace(/\/api\/?$/, "");
    wsUrl = base.replace(/^http/i, "ws") + "/ws";
  } else {
    const origin = window.location.origin.replace(/^http/i, "ws");
    wsUrl = `${origin}/ws`;
  }

  if (!token) return wsUrl;
  const separator = wsUrl.includes("?") ? "&" : "?";
  return `${wsUrl}${separator}token=${encodeURIComponent(token)}`;
}

async function request(path, options = {}) {
  const token = getToken();
  const headers = {
    "Content-Type": "application/json",
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...(options.headers || {}),
  };

  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
  });

  if (res.status === 204) {
    return null;
  }

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return data;
}

function buildQuery(params = {}) {
  const search = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && String(value).trim() !== "") {
      search.set(key, String(value));
    }
  });
  const qs = search.toString();
  return qs ? `?${qs}` : "";
}

export const authApi = {
  login: (payload) =>
    request("/auth/login", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  register: (payload) =>
    request("/auth/register", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  forgotPassword: (payload) =>
    request("/auth/forgot-password", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  resetPassword: (payload) =>
    request("/auth/reset-password", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
};

export const usersApi = {
  list: () => request("/users"),
  create: (payload) =>
    request("/users", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  getMe: () => request("/users/me"),
  updateMe: (payload) =>
    request("/users/me", {
      method: "PATCH",
      body: JSON.stringify(payload),
    }),
};

export const reportsApi = {
  getMyReports: () => request("/reports/mine"),
  createReport: (payload) =>
    request("/reports", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
};

export const moviesApi = {
  list: (params) => request(`/movies${buildQuery(params)}`),
  getById: (id) => request(`/movies/${id}`),
  tmdbCatalog: () => request("/movies/tmdb/catalog"),
  tmdbSearch: (q) => request(`/movies/tmdb/search${buildQuery({ q })}`),
  importTmdb: (tmdbId) =>
    request(`/movies/tmdb/import/${tmdbId}`, {
      method: "POST",
    }),
  create: (payload) =>
    request("/movies", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  update: (id, payload) =>
    request(`/movies/${id}`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    }),
  remove: (id) =>
    request(`/movies/${id}`, {
      method: "DELETE",
    }),
};

export const reviewsApi = {
  list: (params) => request(`/reviews${buildQuery(params)}`),
  listMine: () => request("/reviews/mine"),
  listForModeration: (params) =>
    request(`/reviews/moderation${buildQuery(params)}`),
  create: (payload) =>
    request("/reviews", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  update: (id, payload) =>
    request(`/reviews/${id}`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    }),
  moderate: (id, payload) =>
    request(`/reviews/${id}/moderate`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    }),
  remove: (id) =>
    request(`/reviews/${id}`, {
      method: "DELETE",
    }),
};

export const watchlistApi = {
  get: () => request("/watchlist"),
  add: (movieId) =>
    request(`/watchlist/${movieId}`, {
      method: "POST",
    }),
  toggle: (movieId) =>
    request(`/watchlist/${movieId}/toggle`, {
      method: "POST",
    }),
  remove: (movieId) =>
    request(`/watchlist/${movieId}`, {
      method: "DELETE",
    }),
};

export const hallsApi = {
  list: () => request("/halls"),
  getById: (id) => request(`/halls/${id}`),
  create: (payload) =>
    request("/halls", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  update: (id, payload) =>
    request(`/halls/${id}`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    }),
  updateLayout: (id, payload) =>
    request(`/halls/${id}/layout`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    }),
  remove: (id) =>
    request(`/halls/${id}`, {
      method: "DELETE",
    }),
};

export const showtimesApi = {
  list: (params) => request(`/showtimes${buildQuery(params)}`),
  create: (payload) =>
    request("/showtimes", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  update: (id, payload) =>
    request(`/showtimes/${id}`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    }),
  remove: (id) =>
    request(`/showtimes/${id}`, {
      method: "DELETE",
    }),
};

export const notificationsApi = {
  list: (params) => request(`/notifications${buildQuery(params)}`),
  create: (payload) =>
    request("/notifications", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  markRead: (id) =>
    request(`/notifications/${id}/read`, {
      method: "PATCH",
    }),
  markAllRead: () =>
    request("/notifications/read-all", {
      method: "PATCH",
    }),
  remove: (id) =>
    request(`/notifications/${id}`, {
      method: "DELETE",
    }),
};

export const bookingsApi = {
  list: () => request("/bookings"),
  getById: (id) => request(`/bookings/${id}`),
  create: (payload) =>
    request("/bookings", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  createCheckoutSession: (payload) =>
    request("/bookings/checkout-session", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  confirmCheckoutSession: (sessionId) =>
    request("/bookings/checkout-session/confirm", {
      method: "POST",
      body: JSON.stringify({ sessionId }),
    }),
  cancel: (id, reason) =>
    request(`/bookings/${id}/cancel`, {
      method: "POST",
      body: JSON.stringify({ reason }),
    }),
  remove: (id) =>
    request(`/bookings/${id}`, {
      method: "DELETE",
    }),
  validatePromo: (code, subtotal) =>
    request("/bookings/promo/validate", {
      method: "POST",
      body: JSON.stringify({ code, subtotal }),
    }),
  getSeatStatus: (params) => request(`/bookings/seats/status${buildQuery(params)}`),
  lockSeats: (payload) =>
    request("/bookings/seats/lock", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  unlockSeats: (payload) =>
    request("/bookings/seats/unlock", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  getRevenueReport: () => request("/bookings/reports/revenue"),
};

export const contactApi = {
  send: (payload) =>
    request("/contact", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
};
