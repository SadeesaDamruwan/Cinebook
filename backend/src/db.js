const mongoose = require("mongoose");

function isDBConnected() {
  return mongoose.connection.readyState === 1;
}

async function connectDB() {
  const uri = process.env.MONGO_URI;
  if (!uri) {
    console.warn("MONGO_URI is not set; using in-memory store.");
    return false;
  }

  try {
    await mongoose.connect(uri, {
      serverSelectionTimeoutMS: 5000,
    });
    console.log("Connected to MongoDB");
    return true;
  } catch (err) {
    console.warn(
      `MongoDB connection failed (${err.message}). Falling back to in-memory store.`
    );
    return false;
  }
}

module.exports = { connectDB, isDBConnected };
