const crypto = require("crypto");
const bcrypt = require("bcryptjs");

const users = [];
const reports = [];
const passwordResetTokens = new Map(); // tokenHash -> { userId, expiresAt, used }
const movies = [];
const reviews = [];
const watchlists = new Map(); // userId -> Set<movieId>
const halls = [];
const showtimes = [];
const notifications = [];
const bookings = [];
const promoCodes = [];
const seatLocks = new Map(); // "hallId|date|time|seat" -> { holderId, expiresAt }

function hashToken(rawToken) {
  return crypto.createHash("sha256").update(rawToken).digest("hex");
}

function sanitizeUser(user) {
  const { passwordHash, ...safeUser } = user;
  return safeUser;
}

function seedDefaultAdmin() {
  if (users.length > 0) return;
  if (process.env.NODE_ENV === "production") return;
  const adminEmail = (
    process.env.DEFAULT_ADMIN_EMAIL || "admin@cinebook.local"
  )
    .trim()
    .toLowerCase();
  const adminPassword =
    process.env.DEFAULT_ADMIN_PASSWORD ||
    (process.env.NODE_ENV === "test"
      ? "Admin@12345"
      : crypto.randomBytes(12).toString("base64url"));
  const now = new Date().toISOString();
  users.push({
    id: crypto.randomUUID(),
    name: "Admin User",
    email: adminEmail,
    passwordHash: bcrypt.hashSync(adminPassword, 10),
    role: "admin",
    isActive: true,
    createdAt: now,
    updatedAt: now,
  });
}

function seedMovies() {
  if (movies.length > 0) return;
  movies.push(
    {
      id: "m2",
      title: "Neon Shadows",
      tagline: "Every memory in Neo-Kyoto has a price.",
      genre: "Sci-Fi",
      subGenres: ["Sci-Fi", "Thriller", "Cyberpunk"],
      rating: 8.7,
      duration: "2h 14m",
      language: "English / Japanese",
      releaseDate: "2026-11-25",
      status: "now_showing",
      isPremiere: true,
      price: 2200,
      posterGradient: "from-fuchsia-800 via-purple-950 to-slate-950",
      accentColor: "#d946ef",
      director: "Kogonada",
      cast: ["Dev Patel", "Rinko Kikuchi", "Oscar Isaac"],
      synopsis:
        "A forensic memory-auditor uncovers a deleted syndicate ledger that links the city’s largest neural-cloud corporation to a string of impossible vanishings.",
    },
    {
      id: "m3",
      title: "Last Symphony",
      tagline: "One final performance to silence the storm.",
      genre: "Drama",
      subGenres: ["Drama", "Music"],
      rating: 8.8,
      duration: "2h 06m",
      language: "English",
      releaseDate: "2026-12-01",
      status: "now_showing",
      isPremiere: false,
      price: 1800,
      posterGradient: "from-indigo-800 via-blue-950 to-slate-950",
      accentColor: "#6366f1",
      director: "Damien Chazelle",
      cast: ["Cate Blanchett", "Andrew Garfield", "Paul Mescal"],
      synopsis:
        "Preparing for a historic live broadcast in Vienna, a fiercely perfectionist conductor reunites with her estranged protégé over an unfinished orchestral manuscript.",
    },
    {
      id: "m4",
      title: "Apex Velocity",
      tagline: "380 km/h. Zero margin for error.",
      genre: "Action",
      subGenres: ["Action", "Sport"],
      rating: 8.4,
      duration: "2h 19m",
      language: "English",
      releaseDate: "2026-12-04",
      status: "now_showing",
      isPremiere: false,
      price: 2500,
      posterGradient: "from-emerald-800 via-teal-950 to-slate-950",
      accentColor: "#10b981",
      director: "Joseph Kosinski",
      cast: ["Damson Idris", "Brad Pitt", "Rebecca Ferguson"],
      synopsis:
        "An underdog endurance racing team risks everything at the 24 Hours of Le Mans with an experimental hydrogen-hybrid prototype built against impossible odds.",
    },
    {
      id: "m5",
      title: "Orion Protocol",
      tagline: "Trust no signal from deep orbit.",
      genre: "Action",
      subGenres: ["Action", "Sci-Fi"],
      rating: 8.5,
      duration: "2h 11m",
      language: "English",
      releaseDate: "2026-12-19",
      status: "upcoming",
      isPremiere: false,
      price: 2200,
      posterGradient: "from-rose-800 via-red-950 to-zinc-950",
      accentColor: "#f43f5e",
      director: "Christopher McQuarrie",
      cast: ["Vanessa Kirby", "Idris Elba", "Steven Yeun"],
      synopsis:
        "When an orbital defense satellite goes rogue above the Pacific, a covert extraction crew has ninety minutes to board the station before re-entry.",
    },
    {
      id: "m6",
      title: "Monsoon Nocturne",
      tagline: "Secrets surface when the rain never stops.",
      genre: "Thriller",
      subGenres: ["Thriller", "Mystery"],
      rating: 8.9,
      duration: "2h 02m",
      language: "English",
      releaseDate: "2026-12-26",
      status: "upcoming",
      isPremiere: false,
      price: 1800,
      posterGradient: "from-cyan-800 via-sky-950 to-slate-950",
      accentColor: "#06b6d4",
      director: "Park Chan-wook",
      cast: ["Tang Wei", "Song Kang-ho", "Greta Lee"],
      synopsis:
        "In a coastal port town cut off by monsoon floods, a detective investigating a missing archivist discovers every resident shares the same alibi.",
    },
    {
      id: "m7",
      title: "Solaris Drift",
      tagline: "Light-years from home, gravity is a memory.",
      genre: "Sci-Fi",
      subGenres: ["Sci-Fi", "Drama"],
      rating: 8.6,
      duration: "2h 25m",
      language: "English",
      releaseDate: "2027-01-08",
      status: "upcoming",
      isPremiere: false,
      price: 2200,
      posterGradient: "from-amber-600 via-yellow-900 to-stone-950",
      accentColor: "#eab308",
      director: "Alex Garland",
      cast: ["Cillian Murphy", "Jodie Comer", "Barry Keoghan"],
      synopsis:
        "A solar-sail mission skimming the corona of a dying star encounters an anomalous radio echo matching their own ship’s telemetry.",
    },
    {
      id: "m8",
      title: "Velvet Heist",
      tagline: "Steal the masterpiece. Leave the frame.",
      genre: "Action",
      subGenres: ["Action", "Crime"],
      rating: 8.3,
      duration: "1h 58m",
      language: "English",
      releaseDate: "2027-01-15",
      status: "upcoming",
      isPremiere: false,
      price: 2000,
      posterGradient: "from-purple-800 via-violet-950 to-neutral-950",
      accentColor: "#a855f7",
      director: "Steven Soderbergh",
      cast: ["Zoë Kravitz", "Donald Glover", "Daniel Kaluuya"],
      synopsis:
        "During Milan Fashion Week, four art restorers orchestrate a razor-sharp switch inside a subterranean vault guarded by biometric lasers.",
    }
  );
}

function seedReviews() {
  if (reviews.length > 0) return;
  reviews.push(
    {
      id: "r2",
      movieId: "m2",
      movieTitle: "Neon Shadows",
      userId: null,
      userName: "Maya Lin",
      rating: 5,
      comment: "Dolby Atmos makes the rain and synth score wrap right around your seat.",
      date: "2026-12-08",
      status: "Approved",
      moderatorNote: "",
    },
    {
      id: "r3",
      movieId: "m4",
      movieTitle: "Apex Velocity",
      userId: null,
      userName: "Jordan Vance",
      rating: 4,
      comment: "Cockpit camera work had my heart racing for two straight hours.",
      date: "2026-12-06",
      status: "Flagged",
      moderatorNote: "",
    }
  );
}

function seedHalls() {
  if (halls.length > 0) return;
  halls.push(
    {
      id: "h1",
      name: "Hall 1 • IMAX 3D",
      format: "IMAX Laser 3D",
      priceMultiplier: 1.0,
      basePrice: 2500,
      vipPrice: 3500,
      boxPrice: 6500,
      rows: ["A", "B", "C", "D", "E", "F"],
      cols: 10,
      vipRows: ["D", "E"],
      coupleBoxes: ["BOX1", "BOX2", "BOX3", "BOX4"],
      bookedSeats: [],
      blockedSeats: ["A1", "A10"],
    },
    {
      id: "h2",
      name: "Hall 2 • Dolby Atmos 2D",
      format: "Dolby Atmos 64-Ch",
      priceMultiplier: 0.9,
      basePrice: 1800,
      vipPrice: 2600,
      boxPrice: 5000,
      rows: ["A", "B", "C", "D", "E"],
      cols: 10,
      vipRows: ["D"],
      coupleBoxes: ["BOX1", "BOX2", "BOX3", "BOX4"],
      bookedSeats: [],
      blockedSeats: [],
    },
    {
      id: "h3",
      name: "Hall 3 • Luxe Recliner 2D",
      format: "VIP Recliner Suite",
      priceMultiplier: 1.15,
      basePrice: 2200,
      vipPrice: 3200,
      boxPrice: 7500,
      rows: ["A", "B", "C", "D"],
      cols: 8,
      vipRows: ["C", "D"],
      coupleBoxes: ["BOX1", "BOX2", "BOX3"],
      bookedSeats: [],
      blockedSeats: [],
    }
  );
}

function seedShowtimes() {
  if (showtimes.length > 0) return;
  showtimes.push(
    { id: "st4", movieId: "m2", hallId: "h2", dateId: "d1", times: ["12:15 PM", "04:00 PM", "08:15 PM"] },
    { id: "st5", movieId: "m3", hallId: "h3", dateId: "d1", times: ["02:00 PM", "06:30 PM", "09:45 PM"] },
    { id: "st6", movieId: "m4", hallId: "h1", dateId: "d1", times: ["01:15 PM", "05:00 PM", "08:45 PM"] }
  );
}

function seedNotifications() {
  if (notifications.length > 0) return;
  notifications.push(
    {
      id: "n2",
      userId: null,
      title: "Weekend Promo: 15% Off IMAX Passes",
      message: "Use promo code CINE15 at checkout for 15% off all Friday–Sunday screenings.",
      time: "1 day ago",
      readBy: [],
      type: "promo",
      createdAt: new Date().toISOString(),
    },
    {
      id: "n3",
      userId: null,
      title: "Upcoming Release Alert: Orion Protocol",
      message: "Advance bookings open this Monday at 09:00 AM.",
      time: "3 days ago",
      readBy: [],
      type: "release",
      createdAt: new Date().toISOString(),
    }
  );
}

function seedBookings() {
  if (bookings.length > 0) return;
  bookings.push(
    {
      id: "CB-88412",
      movieId: "m2",
      movieTitle: "Neon Shadows",
      hallId: "h2",
      hallName: "Hall 2 • Dolby Atmos 2D",
      date: "Tue 08 Dec 2026",
      time: "08:15 PM",
      seats: ["C4", "C5"],
      total: 3850.0,
      status: "Completed",
      userId: null,
      customerName: "Alex Mercer",
      customerEmail: "alex.mercer@example.com",
    },
    {
      id: "CB-87905",
      movieId: "m4",
      movieTitle: "Apex Velocity",
      hallId: "h1",
      hallName: "Hall 1 • IMAX 3D",
      date: "Sat 05 Dec 2026",
      time: "05:00 PM",
      seats: ["E4", "E5", "E6"],
      total: 10000.0,
      status: "Completed",
      userId: null,
      customerName: "Elena Rostova",
      customerEmail: "elena.r@example.com",
    }
  );
}

function seedPromoCodes() {
  if (promoCodes.length > 0) return;
  promoCodes.push(
    {
      code: "CINE15",
      discountPercent: 15,
      description: "Weekend IMAX 15% Off",
      active: true,
    },
    {
      code: "WELCOME10",
      discountPercent: 10,
      description: "New Member 10% Off",
      active: true,
    },
    {
      code: "VIP20",
      discountPercent: 20,
      description: "VIP Lounge 20% Off",
      active: true,
    }
  );
}

seedDefaultAdmin();
seedMovies();
seedReviews();
seedHalls();
seedShowtimes();
seedNotifications();
seedBookings();
seedPromoCodes();

module.exports = {
  users,
  reports,
  passwordResetTokens,
  movies,
  reviews,
  watchlists,
  halls,
  showtimes,
  notifications,
  bookings,
  promoCodes,
  seatLocks,
  hashToken,
  sanitizeUser,
};
