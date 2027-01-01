const mongoose = require("mongoose");

const movieSchema = new mongoose.Schema(
  {
    id: { type: String, required: true, unique: true, index: true },
    title: { type: String, required: true, trim: true },
    tagline: { type: String, default: "Now playing in luxury laser auditoriums." },
    genre: { type: String, required: true, trim: true },
    subGenres: { type: [String], default: [] },
    rating: { type: Number, default: 8.5, min: 0, max: 10 },
    duration: { type: String, required: true, trim: true },
    language: { type: String, default: "English" },
    releaseDate: { type: String, default: "" },
    status: {
      type: String,
      enum: ["now_showing", "upcoming"],
      default: "now_showing",
    },
    isPremiere: { type: Boolean, default: false },
    price: { type: Number, required: true, min: 0.01 },
    posterGradient: {
      type: String,
      default: "from-red-800 via-slate-900 to-black",
    },
    accentColor: { type: String, default: "#e50914" },
    tmdbId: { type: Number, index: true, sparse: true },
    posterUrl: { type: String, default: "" },
    backdropUrl: { type: String, default: "" },
    trailerUrl: { type: String, default: "" },
    director: { type: String, default: "TBA" },
    cast: { type: [String], default: ["Lead Ensemble"] },
    synopsis: {
      type: String,
      default: "A high-stakes theatrical spectacle engineered for IMAX Laser.",
    },
  },
  {
    timestamps: true,
    toJSON: {
      transform(_doc, ret) {
        delete ret._id;
        delete ret.__v;
        return ret;
      },
    },
  }
);

movieSchema.index({ title: "text", director: "text", synopsis: "text", genre: "text" });

module.exports = mongoose.model("Movie", movieSchema);
