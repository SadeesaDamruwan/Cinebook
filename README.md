# CineBook — Full-Stack Luxury Cinema Booking System

A full-stack cinema ticketing platform ("Midnight Premiere" theme) built with **React + Vite + Tailwind CSS**, **Express + MongoDB (Mongoose)**, **WebSockets**, **TMDB (The Movie Database)**, **Stripe Checkout (LKR)**, and **scannable QR PNG E-Tickets**.

## Key Features
- **Live TMDB Integration:** Real-time Now Playing & Upcoming movies, live TMDB search, posters/backdrops, cast/director details, and official YouTube trailers.
- **Multi-Cinema & Multi-Tier Seating (LKR):** Choose from 4 cinema locations and 3 auditorium formats with separate LKR pricing for **Standard Seats**, **VIP Seats**, and **Couple Boxes (2 Guests)**.
- **Real-Time Seat Locking & Live Updates:** Per-cinema, per-screening seat availability and WebSocket-powered live seat locks & broadcast announcements.
- **Stripe Checkout & Refunds:** Hosted Stripe Checkout sessions in `LKR` with promo codes (`CINE15`, `WELCOME10`, `VIP20`), race-condition refund protection, and automatic Stripe refunds on cancellation.
- **Scannable QR E-Tickets:** Luxury boarding-pass PNG E-Ticket download (`1200×520`) with a real scannable QR code.
- **Customer & Admin Portals:** Auth (JWT), profile & reporting, watchlist, reviews & moderation, hall pricing/layout configurator, showtime clash checker, live revenue analytics, and CSV export.

## Quick Start

### 1. Backend
```bash
cd backend
cp .env.example .env   # Fill in MONGO_URI, JWT_SECRET, TMDB & STRIPE keys
npm install
npm start              # Runs on http://localhost:5001 (WebSocket on /ws)
```

### 2. Frontend
```bash
npm install
npm run dev            # Runs on http://localhost:5173
```

### 3. Tests, Lint & Build
```bash
npm --prefix backend test   # Integration test suite
npm run lint                # ESLint across src and backend/src
npm run build               # Production Vite bundle
```

### 4. Docker Compose
```bash
JWT_SECRET=$(node -e "console.log(require('crypto').randomBytes(48).toString('hex'))") docker compose up --build
```
- Frontend: `http://localhost:8080` (Nginx proxies `/api/` and `/ws` to backend `:5001`).

## Environment Variables
- **Frontend:** `VITE_API_URL` (default `http://localhost:5001/api`), `VITE_WS_URL` (optional).
- **Backend (`backend/.env`):** `PORT`, `CLIENT_URL`, `JWT_SECRET`, `JWT_EXPIRES_IN`, `MONGO_URI`, `TMDB_API_KEY`, `TMDB_READ_ACCESS_TOKEN`, `STRIPE_SECRET_KEY`.
