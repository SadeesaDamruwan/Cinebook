const assert = require("node:assert/strict");
const crypto = require("node:crypto");
const http = require("node:http");
const net = require("node:net");
const { describe, it, before, after } = require("node:test");

process.env.NODE_ENV = "test";
process.env.JWT_SECRET = "test-jwt-secret-cinebook-at-least-32-chars";
const app = require("../src/app");
const { attachWebSocketServer } = require("../src/realtime");
const { passwordResetTokens, hashToken, users } = require("../src/store");

let server;
let serverPort;
let baseUrl;
let adminToken;
let customerToken;
let secondCustomerToken;
let createdMovieId;
let createdReviewId;
let createdShowtimeId;
let createdBookingId;

async function api(path, { method = "GET", body, token } = {}) {
  const headers = { "Content-Type": "application/json" };
  if (token) headers.Authorization = `Bearer ${token}`;

  const res = await fetch(`${baseUrl}${path}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });

  if (res.status === 204) {
    return { status: 204, data: null };
  }

  const data = await res.json().catch(() => null);
  return { status: res.status, data };
}

before(async () => {
  server = http.createServer(app);
  attachWebSocketServer(server, "/ws");
  await new Promise((resolve) => server.listen(0, resolve));
  const { port } = server.address();
  serverPort = port;
  baseUrl = `http://localhost:${port}/api`;
});

after(async () => {
  if (server) {
    await new Promise((resolve) => server.close(resolve));
  }
});

describe("CineBook Full Integration & System Tests", () => {
  it("health check returns ok and sets security headers", async () => {
    const rawRes = await fetch(`${baseUrl}/health`);
    assert.equal(rawRes.status, 200);
    assert.equal(rawRes.headers.get("x-content-type-options"), "nosniff");
    assert.equal(rawRes.headers.get("x-frame-options"), "DENY");
    assert.equal(rawRes.headers.get("x-powered-by"), null);
    const data = await rawRes.json();
    assert.equal(data.status, "ok");
  });

  it("auth: admin login + customer register + profile + non-leaking password reset", async () => {
    const adminLogin = await api("/auth/login", {
      method: "POST",
      body: { email: "admin@cinebook.local", password: "Admin@12345" },
    });
    assert.equal(adminLogin.status, 200);
    assert.equal(adminLogin.data.user.role, "admin");
    adminToken = adminLogin.data.token;

    const reg = await api("/auth/register", {
      method: "POST",
      body: {
        name: "Test Viewer",
        email: "viewer@test.local",
        password: "Password@123",
      },
    });
    assert.equal(reg.status, 201);
    customerToken = reg.data.token;

    const reg2 = await api("/auth/register", {
      method: "POST",
      body: {
        name: "Second Viewer",
        email: "viewer2@test.local",
        password: "Password@123",
      },
    });
    assert.equal(reg2.status, 201);
    secondCustomerToken = reg2.data.token;

    const me = await api("/users/me", { token: customerToken });
    assert.equal(me.status, 200);
    assert.equal(me.data.user.email, "viewer@test.local");

    // Forgot password must NOT leak resetToken or resetUrl in HTTP response
    const forgot = await api("/auth/forgot-password", {
      method: "POST",
      body: { email: "viewer@test.local" },
    });
    assert.equal(forgot.status, 200);
    assert.equal(forgot.data.resetToken, undefined);
    assert.equal(forgot.data.resetUrl, undefined);

    // Simulate out-of-band token delivery via store
    const viewer = users.find((u) => u.email === "viewer@test.local");
    const outOfBandToken = crypto.randomBytes(32).toString("hex");
    passwordResetTokens.set(hashToken(outOfBandToken), {
      userId: viewer.id,
      expiresAt: Date.now() + 60_000,
      used: false,
    });

    const reset = await api("/auth/reset-password", {
      method: "POST",
      body: { token: outOfBandToken, newPassword: "NewPassword@456" },
    });
    assert.equal(reset.status, 200);
  });

  it("movies: CRUD + search/filters", async () => {
    const create = await api("/movies", {
      method: "POST",
      token: adminToken,
      body: {
        title: "Quantum Horizon",
        genre: "Sci-Fi",
        duration: "2h 10m",
        price: 15.0,
        status: "now_showing",
      },
    });
    assert.equal(create.status, 201);
    createdMovieId = create.data.movie.id;

    const search = await api("/movies?q=Quantum&genre=Sci-Fi");
    assert.equal(search.status, 200);
    assert.equal(search.data.movies.length, 1);

    const update = await api(`/movies/${createdMovieId}`, {
      method: "PATCH",
      token: adminToken,
      body: { price: 16.5 },
    });
    assert.equal(update.status, 200);
    assert.equal(update.data.movie.price, 16.5);
  });

  it("reviews: CRUD + moderation", async () => {
    const create = await api("/reviews", {
      method: "POST",
      token: customerToken,
      body: { movieId: createdMovieId, rating: 5, comment: "Amazing sound!" },
    });
    assert.equal(create.status, 201);
    createdReviewId = create.data.review.id;

    const mod = await api(`/reviews/${createdReviewId}/moderate`, {
      method: "PATCH",
      token: adminToken,
      body: { status: "Flagged", moderatorNote: "Check spoiler" },
    });
    assert.equal(mod.status, 200);
    assert.equal(mod.data.review.status, "Flagged");

    const del = await api(`/reviews/${createdReviewId}`, {
      method: "DELETE",
      token: adminToken,
    });
    assert.equal(del.status, 204);
  });

  it("watchlist: toggle movie on/off", async () => {
    const on = await api(`/watchlist/${createdMovieId}/toggle`, {
      method: "POST",
      token: customerToken,
    });
    assert.equal(on.status, 200);
    assert.equal(on.data.watchlisted, true);

    const off = await api(`/watchlist/${createdMovieId}/toggle`, {
      method: "POST",
      token: customerToken,
    });
    assert.equal(off.status, 200);
    assert.equal(off.data.watchlisted, false);
  });

  it("halls & showtimes: layout update + clash checking", async () => {
    const layout = await api("/halls/h2/layout", {
      method: "PATCH",
      token: adminToken,
      body: { blockedSeats: ["A1"] },
    });
    assert.equal(layout.status, 200);
    assert.deepEqual(layout.data.hall.blockedSeats, ["A1"]);

    const clash = await api("/showtimes", {
      method: "POST",
      token: adminToken,
      body: { movieId: "m4", hallId: "h1", dateId: "d1", times: ["01:30 PM"] },
    });
    assert.equal(clash.status, 409);

    // Intra-request overlapping times must be rejected with 409
    const intraClash = await api("/showtimes", {
      method: "POST",
      token: adminToken,
      body: {
        movieId: createdMovieId,
        hallId: "h3",
        dateId: "d2",
        times: ["07:00 PM", "07:30 PM"],
      },
    });
    assert.equal(intraClash.status, 409);

    const ok = await api("/showtimes", {
      method: "POST",
      token: adminToken,
      body: { movieId: createdMovieId, hallId: "h3", dateId: "d2", times: ["07:00 PM"] },
    });
    assert.equal(ok.status, 201);
    createdShowtimeId = ok.data.showtime.id;

    // PATCH must reject invalid time formats with 400
    const badPatch = await api(`/showtimes/${createdShowtimeId}`, {
      method: "PATCH",
      token: adminToken,
      body: { times: ["not-a-time"] },
    });
    assert.equal(badPatch.status, 400);

    const del = await api(`/showtimes/${createdShowtimeId}`, {
      method: "DELETE",
      token: adminToken,
    });
    assert.equal(del.status, 204);
  });

  it("notifications: requires auth, isolates per-user read state, and creates broadcasts", async () => {
    const unauth = await api("/notifications");
    assert.equal(unauth.status, 401);

    const created = await api("/notifications", {
      method: "POST",
      token: adminToken,
      body: { title: "Test Alert", message: "Doors open early", type: "promo" },
    });
    assert.equal(created.status, 201);

    const readAll = await api("/notifications/read-all", {
      method: "PATCH",
      token: customerToken,
    });
    assert.equal(readAll.status, 200);
    assert.equal(
      readAll.data.notifications.some((n) => n.unread),
      false
    );

    // Second customer must still see the broadcast as unread
    const otherUserList = await api("/notifications", {
      token: secondCustomerToken,
    });
    assert.equal(otherUserList.status, 200);
    const alertForOther = otherUserList.data.notifications.find(
      (n) => n.id === created.data.notification.id
    );
    assert.ok(alertForOther);
    assert.equal(alertForOther.unread, true);
  });

  it("promo codes: validates CINE15 and rejects unknown code", async () => {
    const valid = await api("/bookings/promo/validate", {
      method: "POST",
      body: { code: "CINE15", subtotal: 40 },
    });
    assert.equal(valid.status, 200);
    assert.equal(valid.data.discountPercent, 15);
    assert.equal(valid.data.discountAmount, 6);

    const invalid = await api("/bookings/promo/validate", {
      method: "POST",
      body: { code: "NOPE99", subtotal: 40 },
    });
    assert.equal(invalid.status, 404);
  });

  it("seat locking: requires auth, locks seats, blocks second user, unlocks cleanly", async () => {
    const unauthLock = await api("/bookings/seats/lock", {
      method: "POST",
      body: {
        hallId: "h2",
        date: "Sat 12 Dec 2026",
        time: "08:00 PM",
        seats: ["B1"],
      },
    });
    assert.equal(unauthLock.status, 401);

    // Invalid seat coordinates must be rejected with 400
    const invalidSeatLock = await api("/bookings/seats/lock", {
      method: "POST",
      token: customerToken,
      body: {
        hallId: "h2",
        date: "Sat 12 Dec 2026",
        time: "08:00 PM",
        seats: ["Z99"],
      },
    });
    assert.equal(invalidSeatLock.status, 400);

    const lock1 = await api("/bookings/seats/lock", {
      method: "POST",
      token: customerToken,
      body: {
        hallId: "h2",
        date: "Sat 12 Dec 2026",
        time: "08:00 PM",
        seats: ["B1", "B2"],
      },
    });
    assert.equal(lock1.status, 200);

    const lock2 = await api("/bookings/seats/lock", {
      method: "POST",
      token: secondCustomerToken,
      body: {
        hallId: "h2",
        date: "Sat 12 Dec 2026",
        time: "08:00 PM",
        seats: ["B2"],
      },
    });
    assert.equal(lock2.status, 409);

    const unlock = await api("/bookings/seats/unlock", {
      method: "POST",
      token: customerToken,
      body: {
        hallId: "h2",
        date: "Sat 12 Dec 2026",
        time: "08:00 PM",
        seats: ["B1", "B2"],
      },
    });
    assert.equal(unlock.status, 200);
  });

  it("bookings: enforces auth & IDOR protection, prevents double-booking, cancels, reports revenue", async () => {
    const unauthBook = await api("/bookings", {
      method: "POST",
      body: {
        movieId: createdMovieId,
        hallId: "h2",
        date: "Sun 13 Dec 2026",
        time: "07:00 PM",
        seats: ["B5"],
      },
    });
    assert.equal(unauthBook.status, 401);

    // Invalid seat coordinates must be rejected with 400
    const invalidSeatBook = await api("/bookings", {
      method: "POST",
      token: customerToken,
      body: {
        movieId: createdMovieId,
        hallId: "h2",
        date: "Sun 13 Dec 2026",
        time: "07:00 PM",
        seats: ["A99"],
      },
    });
    assert.equal(invalidSeatBook.status, 400);

    // Per-screening seat status must not include unrelated static hall seats
    const seatStatusOtherSlot = await api(
      "/bookings/seats/status?hallId=h2&date=Mon%2014%20Dec%202026&time=09:00%20PM"
    );
    assert.equal(seatStatusOtherSlot.status, 200);
    assert.deepEqual(seatStatusOtherSlot.data.bookedSeats, []);

    const declined = await api("/bookings", {
      method: "POST",
      token: customerToken,
      body: {
        movieId: createdMovieId,
        hallId: "h2",
        date: "Sun 13 Dec 2026",
        time: "07:00 PM",
        seats: ["B5"],
        promoCode: "CINE15",
        payment: { simulateFailure: true },
      },
    });
    assert.equal(declined.status, 402);

    const booked = await api("/bookings", {
      method: "POST",
      token: customerToken,
      body: {
        movieId: createdMovieId,
        hallId: "h2",
        date: "Sun 13 Dec 2026",
        time: "07:00 PM",
        seats: ["B5", "D2", "BOX1"],
        promoCode: "CINE15",
        customerName: "Test Viewer",
      },
    });
    assert.equal(booked.status, 201);
    assert.equal(booked.data.booking.status, "Confirmed");
    assert.equal(booked.data.booking.promoCode, "CINE15");
    // Hall 2: Standard B5 (1800) + VIP D2 (2600) + Couple Box BOX1 (5000) = 9400
    assert.equal(booked.data.booking.subtotal, 9400);
    createdBookingId = booked.data.booking.id;

    // IDOR protection: unauthenticated & other customer cannot view or cancel
    const unauthGet = await api(`/bookings/${createdBookingId}`);
    assert.equal(unauthGet.status, 401);

    const otherGet = await api(`/bookings/${createdBookingId}`, {
      token: secondCustomerToken,
    });
    assert.equal(otherGet.status, 403);

    const otherCancel = await api(`/bookings/${createdBookingId}/cancel`, {
      method: "POST",
      token: secondCustomerToken,
      body: { reason: "Malicious cancel" },
    });
    assert.equal(otherCancel.status, 403);

    // Booking confirmation notification must not leak to second customer
    const secondUserNotifs = await api("/notifications", {
      token: secondCustomerToken,
    });
    assert.equal(
      secondUserNotifs.data.notifications.some((n) =>
        n.title.includes(createdBookingId)
      ),
      false
    );

    const dup = await api("/bookings", {
      method: "POST",
      token: customerToken,
      body: {
        movieId: createdMovieId,
        hallId: "h2",
        date: "Sun 13 Dec 2026",
        time: "07:00 PM",
        seats: ["B5"],
      },
    });
    assert.equal(dup.status, 409);

    // Same seat & time at a DIFFERENT cinema must remain available
    const diffCinemaStatus = await api(
      "/bookings/seats/status?cinemaName=CineBook%20Harborfront&hallId=h2&date=Sun%2013%20Dec%202026&time=07:00%20PM"
    );
    assert.equal(diffCinemaStatus.status, 200);
    assert.deepEqual(diffCinemaStatus.data.bookedSeats, []);

    // Reporting a user by email works cleanly
    const reportByEmail = await api("/reports", {
      method: "POST",
      token: customerToken,
      body: {
        reportedUserId: "viewer2@test.local",
        reason: "Spam test",
      },
    });
    assert.equal(reportByEmail.status, 201);

    const rev = await api("/bookings/reports/revenue", { token: adminToken });
    assert.equal(rev.status, 200);
    assert.ok(rev.data.summary.grossRevenue > 0);
    assert.ok(rev.data.byMovie.length >= 1);

    const cancel = await api(`/bookings/${createdBookingId}/cancel`, {
      method: "POST",
      token: customerToken,
      body: { reason: "Change of plans" },
    });
    assert.equal(cancel.status, 200);
    assert.equal(cancel.data.booking.status, "Cancelled");

    const rebook = await api("/bookings", {
      method: "POST",
      token: customerToken,
      body: {
        movieId: createdMovieId,
        hallId: "h2",
        date: "Sun 13 Dec 2026",
        time: "07:00 PM",
        seats: ["B5"],
      },
    });
    assert.equal(rebook.status, 201);
    assert.match(rebook.data.booking.id, /^CB-\d{6}$/);

    // Completed bookings cannot be cancelled
    const markCompleted = await api(`/bookings/${rebook.data.booking.id}`, {
      method: "PATCH",
      token: adminToken,
      body: { status: "Completed" },
    });
    assert.equal(markCompleted.status, 200);

    const cancelCompleted = await api(
      `/bookings/${rebook.data.booking.id}/cancel`,
      {
        method: "POST",
        token: customerToken,
        body: { reason: "Late cancel attempt" },
      }
    );
    assert.equal(cancelCompleted.status, 400);

    const delMovie = await api(`/movies/${createdMovieId}`, {
      method: "DELETE",
      token: adminToken,
    });
    assert.equal(delMovie.status, 204);
  });

  it("websocket: rejects unauthenticated upgrade and accepts valid JWT", async () => {
    const upgradeRequest = (path) =>
      new Promise((resolve, reject) => {
        const key = crypto.randomBytes(16).toString("base64");
        const socket = net.connect(serverPort, "127.0.0.1", () => {
          socket.write(
            `GET ${path} HTTP/1.1\r\nHost: localhost:${serverPort}\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Key: ${key}\r\nSec-WebSocket-Version: 13\r\n\r\n`
          );
        });
        let data = "";
        socket.on("data", (chunk) => {
          data += chunk.toString("utf8");
          if (data.includes("\r\n\r\n")) {
            const statusLine = data.split("\r\n")[0];
            socket.destroy();
            resolve(statusLine);
          }
        });
        socket.on("error", reject);
      });

    const unauthStatus = await upgradeRequest("/ws");
    assert.ok(unauthStatus.includes("401"), `Expected 401, got ${unauthStatus}`);

    const authStatus = await upgradeRequest(`/ws?token=${encodeURIComponent(customerToken)}`);
    assert.ok(authStatus.includes("101"), `Expected 101, got ${authStatus}`);
  });
});
